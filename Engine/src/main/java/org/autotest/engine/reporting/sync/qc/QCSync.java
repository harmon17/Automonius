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
package org.autotest.engine.reporting.sync.qc;

import org.autotest.engine.core.Control;
import org.autotest.engine.reporting.sync.Sync;
import org.autotest.engine.reporting.util.TestInfo;
import org.autotest.engine.util.data.KeyMap;
import java.io.File;
import java.lang.reflect.Method;
import java.util.List;
import java.util.Properties;
import java.util.logging.Level;
import java.util.logging.Logger;
import org.json.simple.JSONObject;

/**
 * Quality Center (HP ALM) COM sync adapter.
 * Loads {@code QualityCenter} and {@code ITDConnection4} optionally via reflection
 * so Engine compiles and runs cleanly cross-platform without {@code qc-connection}.
 */
public class QCSync implements Sync {

    private static final String QC_CLASS = "org.autotest.qcconnection.qualitycenter.QualityCenter";
    private static final String TD_CONN_CLASS = "org.autotest.qcconnection.qcupdation.ITDConnection4";
    private static final Logger LOG = Logger.getLogger(QCSync.class.getName());

    private Object qc;
    private Object qcCon;
    private Class<?> tdConnClass;

    public QCSync(String Url, String UserID, String Password, String Domain,
            String Project) {
        LOG.info("Initializing TM integration with Quality Center");
        try {
            Class<?> qcClass = Class.forName(QC_CLASS);
            tdConnClass = Class.forName(TD_CONN_CLASS);
            qc = qcClass.getDeclaredConstructor().newInstance();
            Method loginMethod = qcClass.getMethod("QClogin",
                    String.class, String.class, String.class, String.class, String.class);
            qcCon = loginMethod.invoke(qc, Url, UserID, Password, Domain, Project);
        } catch (ClassNotFoundException ex) {
            LOG.log(Level.WARNING,
                    "Legacy QC COM module (qc-connection) is not installed; use QC_REST (QCRestSync) for cross-platform ALM integration.",
                    ex);
        } catch (Exception ex) {
            LOG.log(Level.SEVERE, null, ex);
        }
    }

    /**
     * 
     * @param ops
     */
    public QCSync(Properties ops) {
        this(ops.getProperty("QCUrl"),
                ops.getProperty("QCUserName"),
                ops.getProperty("QCPassword"),
                ops.getProperty("QCDomain"),
                ops.getProperty("QCProject"));
    }

    @Override
    public boolean isConnected() {
        if (qcCon == null) {
            return false;
        }
        try {
            Object result = qcCon.getClass().getMethod("connected").invoke(qcCon);
            return Boolean.TRUE.equals(result);
        } catch (Exception ex) {
            LOG.log(Level.SEVERE, null, ex);
            return false;
        }
    }

    @Override
    public synchronized boolean updateResults(TestInfo tc, String status,
            List<File> attach) {
        if (qc == null || qcCon == null || tdConnClass == null) {
            LOG.warning("QC COM sync skipped — qc-connection is unavailable or not connected.");
            return false;
        }
        try {
            String tsPath = Control.exe.getExecSettings().getTestMgmgtSettings().getProperty("qcTestsetLocation");
            String tsName = Control.exe.getExecSettings().getTestMgmgtSettings().getProperty("qcTestsetName");
            Properties vMap = tc.getMap();
            vMap.putAll(Control.exe.getProject().getProjectSettings().getUserDefinedSettings());
            tsPath = KeyMap.resolveContextVars(tsPath, vMap);
            tsName = KeyMap.resolveContextVars(tsName, vMap);
            Method updateMethod = qc.getClass().getMethod("QCUpdateTCStatus",
                    tdConnClass, String.class, String.class, String.class,
                    String.class, String.class, String.class, String.class, List.class);
            Object updated = updateMethod.invoke(qc, qcCon, tsPath, tsName, tc.testScenario,
                    tc.testCase, "[1]", tc.testCase + "@" + tc.date + "_" + tc.time, status, attach);
            if (Boolean.TRUE.equals(updated)) {
                System.out.println("Result Updated  in QC-ALM !!!");
                return true;
            } else {
                System.out.println("Error while Updating Result in QC-ALM !!!");
            }
        } catch (Exception ex) {
            System.out.println("Error while Updating Result in QC-ALM !!!");
            LOG.log(Level.SEVERE, null, ex);
        }
        return false;
    }

    @Override
    public void disConnect() {
        if (qcCon == null) {
            return;
        }
        for (String methodName : new String[]{"logout", "disconnect", "releaseConnection", "dispose"}) {
            try {
                qcCon.getClass().getMethod(methodName).invoke(qcCon);
            } catch (Exception ex) {
                LOG.log(Level.FINE, "QC disconnect step '" + methodName + "' failed: " + ex.getMessage(), ex);
            }
        }
    }

    @Override
    public String getModule() {
        return "QC";
    }

    @Override
    public String createIssue(JSONObject issue, List<File> attach) {
        return null;
    }

}
