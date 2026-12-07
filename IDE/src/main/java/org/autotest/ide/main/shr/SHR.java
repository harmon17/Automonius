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
package org.autotest.ide.main.shr;

import org.autotest.extension.server.ExtensionServer;
import org.autotest.ide.main.mainui.AppMainFrame;
import org.autotest.ide.main.shr.image.ImageSpy;
import org.autotest.ide.main.shr.mobile.MobileObjectSpy;
import org.autotest.ide.main.shr.web.ObjectHeal;
import org.autotest.ide.main.shr.web.ObjectSpy;
import org.autotest.ide.main.shr.web.Recorder;
import org.autotest.ide.settings.AppSettings;
import java.util.logging.Level;
import java.util.logging.Logger;
import javax.swing.JOptionPane;

/**
 * Spy / Heal / Recorder coordinator.
 * Browser extension socket tooling ({@code ExtensionConnect}) is loaded lazily
 * only when the user explicitly opens Object Spy, Object Heal, or Recorder.
 */
public class SHR {

    private static final Logger LOG = Logger.getLogger(SHR.class.getName());
    private static final String EXTENSION_SERVER_CLASS = "org.autotest.extension.server.ExtensionServer";

    private final AppMainFrame sMainFrame;
    private ObjectHeal objHeal;
    private ObjectSpy objSpy;
    private Recorder recorder;
    private final ImageSpy imageSpy;
    private final MobileObjectSpy mobileObjectSpy;
    private boolean serverStarted = false;

    public SHR(AppMainFrame sMainFrame) {
        this.sMainFrame = sMainFrame;
        mobileObjectSpy = new MobileObjectSpy(sMainFrame);
        imageSpy = new ImageSpy(sMainFrame);
    }

    private static boolean isExtensionConnectAvailable() {
        try {
            Class.forName(EXTENSION_SERVER_CLASS, false, SHR.class.getClassLoader());
            return true;
        } catch (ClassNotFoundException | NoClassDefFoundError ex) {
            return false;
        }
    }

    private boolean ensureExtensionReady(String featureName) {
        if (!isExtensionConnectAvailable()) {
            LOG.log(Level.WARNING, "{0} unavailable: optional ExtensionConnect module is not installed.", featureName);
            JOptionPane.showMessageDialog(sMainFrame,
                    featureName + " requires the optional ExtensionConnect module.",
                    featureName + " Unavailable",
                    JOptionPane.INFORMATION_MESSAGE);
            return false;
        }
        return startServer();
    }

    private ObjectHeal getObjHeal() {
        if (objHeal == null) {
            objHeal = new ObjectHeal(sMainFrame);
            if (sMainFrame.getProject() != null) {
                objHeal.load();
            }
        }
        return objHeal;
    }

    private ObjectSpy getObjSpy() {
        if (objSpy == null) {
            objSpy = new ObjectSpy(sMainFrame);
            if (sMainFrame.getProject() != null) {
                objSpy.load();
            }
        }
        return objSpy;
    }

    private Recorder getRecorder() {
        if (recorder == null) {
            recorder = new Recorder(sMainFrame);
            if (sMainFrame.getProject() != null) {
                recorder.load();
            }
        }
        return recorder;
    }

    public void load() {
        if (objHeal != null) {
            objHeal.load();
        }
        if (objSpy != null) {
            objSpy.load();
        }
        if (recorder != null) {
            recorder.load();
        }
        mobileObjectSpy.load();
        imageSpy.load();
    }

    public void showObjectSpy() {
        if (!ensureExtensionReady("Object Spy")) {
            return;
        }
        if (objHeal != null && objHeal.isVisible()) {
            objHeal.closeWindow();
        }
        ObjectSpy spy = getObjSpy();
        if (spy.isVisible()) {
            spy.setState(ObjectSpy.NORMAL);
        } else {
            spy.pack();
            spy.setLocation(0, 0);
            spy.setSize(300, spy.getHeight() - 40);
            spy.start();
            spy.setVisible(true);
        }
    }

    public void showObjectHeal() {
        if (!ensureExtensionReady("Object Heal")) {
            return;
        }
        if (objSpy != null && objSpy.isVisible()) {
            objSpy.closeWindow();
        }
        ObjectHeal heal = getObjHeal();
        if (heal.isVisible()) {
            heal.setState(ObjectHeal.NORMAL);
        } else {
            heal.pack();
            heal.setLocation(0, 0);
            heal.setSize(400, heal.getHeight() - 40);
            heal.start();
            heal.setVisible(true);
        }
    }

    public void showMobileSpy() {
        if (mobileObjectSpy.isVisible()) {
            mobileObjectSpy.setState(MobileObjectSpy.NORMAL);
        } else {
            mobileObjectSpy.setLocationRelativeTo(null);
            mobileObjectSpy.setLocation(mobileObjectSpy.getLocation().x, 0);
            mobileObjectSpy.setVisible(true);
            mobileObjectSpy.reloadEmulators();
        }
    }

    public void showImageSpy() {
        if (imageSpy.isVisible()) {
            imageSpy.setState(ImageSpy.NORMAL);
        } else {
            imageSpy.showImageSpy();
            imageSpy.toFront();
        }
    }

    public void startRecorder() {
        if (!ensureExtensionReady("Recorder")) {
            return;
        }
        if (objHeal != null && objHeal.isVisible()) {
            objHeal.closeWindow();
        }
        if (objSpy != null && objSpy.isVisible()) {
            objSpy.closeWindow();
        }
        getRecorder().start();
    }

    public void stopRecorder() {
        if (recorder != null) {
            recorder.stop();
        }
    }

    public void stopServerIfAny() {
        if (!serverStarted) {
            return;
        }
        try {
            ExtensionServer.get().stop();
        } catch (Throwable ex) {
            LOG.log(Level.FINE, "Skipped stopping ExtensionServer: " + ex.getMessage(), ex);
        } finally {
            serverStarted = false;
        }
    }

    private boolean startServer() {
        try {
            int port = Integer.valueOf(AppSettings.get(AppSettings.APP_SETTINGS.ADDON_PORT.getKey()));
            ExtensionServer.get().startOn(port);
            serverStarted = true;
            return true;
        } catch (Throwable ex) {
            LOG.log(Level.WARNING, "Failed to start optional ExtensionServer: " + ex.getMessage(), ex);
            return false;
        }
    }

}
