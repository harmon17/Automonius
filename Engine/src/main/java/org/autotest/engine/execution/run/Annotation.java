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
package org.autotest.engine.execution.run;

import org.autotest.engine.commands.General;
import org.autotest.engine.core.CommandControl;

/**
 *
 * 
 */
public class Annotation extends General {

    public Annotation(CommandControl cc) {
        super(cc);
    }

    public void beforeStepExecution() {
    }

    public void afterStepExecution() {
        Report.getCurrentStatus();//To get the status of current executed step
        if (Report.isStepPassed()) {
            //do something
        } else {

        }
    }

}
