/*
 * Copyright 2026 Henrie Kenneth Mesa (Modified for AutoTest)
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
package org.autotest.engine.core;

import org.autotest.datalib.component.Project;
import org.autotest.datalib.testdata.TestDataFactory;
import org.autotest.engine.cli.LookUp;
import org.autotest.engine.commands.database.General;
import org.autotest.engine.constants.FilePath;
import org.autotest.engine.constants.SystemDefaults;
import org.autotest.engine.drivers.SeleniumDriver;
import org.autotest.engine.drivers.WebDriverFactory;
import org.autotest.engine.execution.exception.UnCaughtException;
import org.autotest.engine.execution.run.ProjectRunner;
import org.autotest.engine.mail.Mailer;
import org.autotest.engine.reporting.SummaryReport;
import org.autotest.engine.reporting.impl.ConsoleReport;
import org.autotest.engine.reporting.util.DateTimeUtils;
import org.autotest.engine.support.Status;
import org.autotest.engine.support.methodInf.MethodInfoManager;
import org.autotest.engine.support.reflect.MethodExecutor;
import org.autotest.util.encryption.Encryption;
import org.autotest.engine.reporting.reportportal.ReportPortalClient;
import java.sql.SQLException;
import java.util.Date;
import java.util.concurrent.TimeUnit;
import java.util.logging.Level;
import java.util.logging.Logger;

public class Control {

    static {
        System.setProperty("java.util.logging.SimpleFormatter.format",
                "%1$tY-%1$tm-%1$td %1$tH:%1$tM:%1$tS:%1$tmS %1$tz [%4$-4s] %2$s:%5$s%6$s%n");
    }
    private static final Logger LOG = Logger.getLogger(Control.class.getName());

    public static SummaryReport ReportManager;
    public Boolean executionFinished = false;
    public static ProjectRunner exe;
    private static volatile boolean lastRunPassed = false;
    
    private static SeleniumDriver seleniumDriver;

    public static boolean isLastRunPassed() {
        return lastRunPassed;
    }

    private static void start() {
        lastRunPassed = false;
        do {
            Control control = new Control();
            control.startRun();
            lastRunPassed = ReportManager != null && Boolean.TRUE.equals(ReportManager.isPassed());
            control.resetAll();
        } while (exe != null && exe.retryExecution());
        ConsoleReport.reset();
    }

    public static void call(Project project) throws UnCaughtException {
        lastRunPassed = false;
        RunManager.init();
        exe = ProjectRunner.load(project);
        start();
    }

    public static void call() throws UnCaughtException {
        lastRunPassed = false;
        RunManager.init();
        if (exe == null) {
            exe = ProjectRunner.load(RunManager.getGlobalSettings().getProjectPath());
        }
        start();
    }

    public static Project getCurrentProject() {
        if (exe != null) {
            return exe.getProject();
        }
        return null;
    }

    void resetAll() {
        boolean passed = ReportManager != null && Boolean.TRUE.equals(ReportManager.isPassed());
        if (exe != null) {
            exe.afterExecution(passed);
        }
        SystemDefaults.resetAll();
        SummaryReport.reset();
        ReportManager = null;
        RunManager.clear();
    }

    private void addShutDownHook() {
        Runtime.getRuntime().addShutdownHook(new Thread() {
            @Override
            public void run() {
                if (!executionFinished) {
                    endExecution();
                    if (General.dbconnection != null) {
                        try {
                            General.dbconnection.close();
                        } catch (SQLException ex) {
                            Logger.getLogger(Control.class.getName()).log(Level.SEVERE, null, ex);
                        }
                    }
                    ConsoleReport.reset();
                }
            }
        });
    }

    private void initRun() throws Exception {
        executionFinished = false;
        addShutDownHook();
        FilePath.initDateTime();
        MethodExecutor.init();
        ConsoleReport.init();
        SystemDefaults.printSystemInfo();
        System.out.println("Run Started on " + new Date().toString());
        System.out.println("Loading Browser Profile");
        WebDriverFactory.initDriverLocation(exe.getProject().getProjectSettings());
        System.out.println("Loading RunManager");
        RunManager.loadRunManager();
        System.out.println("Initializing Report");
        ReportManager = new SummaryReport(); 
    }

    private void startRun() {
        try {
            initRun();
            TMIntegration.init(ReportManager);
            ReportManager.createReport(DateTimeUtils.DateTimeNow(), RunManager.queue().size());
            ThreadPool threadPool = new ThreadPool(
                    exe.getExecSettings().getRunSettings().getThreadCount(),
                    exe.getExecSettings().getRunSettings().getExecutionTimeOut(),
                    exe.getExecSettings().getRunSettings().isGridExecution());
            System.out.println("Run Manager " + !RunManager.queue().isEmpty());
            System.out.println("Continue Execution " + !SystemDefaults.stopExecution.get());
            while (!RunManager.queue().isEmpty() && !SystemDefaults.stopExecution.get()) {
                Task t = null;
                try {
                    RunContext currentContext = RunManager.queue().remove();
                    t = new Task(currentContext);
                    threadPool.execute(t, currentContext.Browser);
                } catch (Exception ex) {
                    Logger.getLogger(Control.class.getName()).log(Level.SEVERE, null, ex);
                    if (t != null) {
                        t.seleniumDriver.closeBrowser();
                    }
                }
            }
            threadPool.shutdownExecution();

            if (threadPool.awaitTermination(exe.getExecSettings()
                    .getRunSettings().getExecutionTimeOut(), TimeUnit.MINUTES)) {
            } else {
                Logger.getLogger(Control.class.getName()).log(Level.SEVERE, "Execution stopped due to Timeout [{0}]",
                        exe.getExecSettings().getRunSettings().getExecutionTimeOut());
                threadPool.shutdownNow();
                SystemDefaults.stopExecution.set(true);
            }

        } catch (Exception ex) {
            LOG.log(Level.SEVERE, ex.getMessage(), ex);
            if (ReportManager != null) {
                SystemDefaults.reportComplete.set(false);
                ReportManager.updateTestCaseResults("[Unknown Error]", "---", ex.getMessage(), "", "Unknown", "Unknown",
                        Status.FAIL, "");
            }
        } finally {
            while (SystemDefaults.reportComplete.get()) {
                SystemDefaults.pollWait();
            }
            endExecution();
        }
    }

    static SeleniumDriver getSeDriver() {
        return seleniumDriver;
    }

    static void setSeDriver(SeleniumDriver seDriver) {
        seleniumDriver = seDriver;
    }

    private void endExecution() {
        executionFinished = true;
        System.out.println("Run Finished on " + new Date().toString());
        try {
            if (ReportManager != null) {
                ReportManager.finalizeReport();
                if (ReportManager.sync != null) {
                    ReportManager.sync.disConnect();
                }
                Mailer.send();
            }
            if (seleniumDriver != null) {
                seleniumDriver.closeBrowser();
            }

        } catch (Exception ex) {
            Logger.getLogger(Control.class.getName()).log(Level.SEVERE, null, ex);
        }

    }

    private static void initDeps() {
        TestDataFactory.load();
        MethodInfoManager.load();
        Encryption.getInstance();
    }

    public static void main(String[] args) throws UnCaughtException {
        initDeps();
        if (args != null && args.length > 0) {
            int exitCode = LookUp.exeWithStatus(args);
            System.exit(exitCode);
        } else {
            call();
        }
    }

}
