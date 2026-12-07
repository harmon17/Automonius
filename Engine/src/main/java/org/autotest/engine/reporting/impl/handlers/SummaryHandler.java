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
package org.autotest.engine.reporting.impl.handlers;

import org.autotest.engine.core.RunContext;
import org.autotest.engine.reporting.SummaryReport;
import org.autotest.engine.reporting.TestCaseReport;
import org.autotest.engine.reporting.intf.OverviewReport;
import org.autotest.engine.reporting.performance.har.Har;
import org.autotest.engine.support.Status;

/**
 *
 * 
 */
public class SummaryHandler implements OverviewReport {

    public SummaryReport report;

    public SummaryHandler(SummaryReport report) {
        this.report = report;
    }

    @Override
    public void createReport(String runTime,int size) {
   
    }

    @Override
    public void updateTestCaseResults(String testScenario, String testCase,
            String Iteration, String testDescription, String executionTime, 
            String fileName, Status state, String Browser) {
    }

    @Override
    public void updateTestCaseResults(RunContext runContext, TestCaseReport report,
            Status state, String executionTime) {
    }

    @Override
    public void finalizeReport() {

    }

    @SuppressWarnings("rawtypes")
	public void addHar(Har<String, Har.Log> h, TestCaseReport report, String pageName) {

    }

}
