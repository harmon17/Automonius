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
package org.autotest.ide.main.mainui;

import org.autotest.datalib.component.Project;
import org.autotest.engine.constants.SystemDefaults;
import org.autotest.engine.core.Control;
import org.autotest.engine.execution.exception.UnCaughtException;
import org.autotest.ide.settings.AppSettings;
import org.autotest.ide.settings.AppSettings.APP_SETTINGS;
import org.autotest.ide.util.logging.UILogger;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 *
 * 
 */
public class EngineConfig {

    public static void runProject(Project project) {
        try {
            int defWaitTime = Integer.valueOf(AppSettings.get(APP_SETTINGS.DEFAULT_WAIT_TIME.getKey()));
            int elementWaitTime = Integer.valueOf(AppSettings.get(APP_SETTINGS.ELEMENT_WAIT_TIME.getKey()));
            SystemDefaults.elementWaitTime.set(elementWaitTime);
            SystemDefaults.waitTime.set(defWaitTime);
            Boolean standAlone = Boolean.valueOf(AppSettings.get(APP_SETTINGS.STANDALONE_REPORT.getKey()));
            if (standAlone) {
                SystemDefaults.CLVars.put("createStandaloneReport", "true");
            } else {
                SystemDefaults.CLVars.remove("createStandaloneReport");
            }
            Control.call(project);
            UILogger.get().revertToDefault();
        } catch (UnCaughtException ex) {
            Logger.getLogger(EngineConfig.class.getName()).log(Level.SEVERE, null, ex);
        }
    }
}
