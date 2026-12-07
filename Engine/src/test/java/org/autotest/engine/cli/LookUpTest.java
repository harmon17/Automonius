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
package org.autotest.engine.cli;

import static org.testng.Assert.assertEquals;
import org.testng.annotations.Test;

public class LookUpTest {

    @Test
    public void testInfoFlagReturnsZero() {
        assertEquals(LookUp.exeWithStatus(new String[]{"-hi"}), 0);
        assertEquals(LookUp.exeWithStatus(new String[]{"-help"}), 0);
    }

    @Test
    public void testUnknownOptionReturnsNonZero() {
        assertEquals(LookUp.exeWithStatus(new String[]{"-nonexistent_flag"}), 1);
    }

    @Test
    public void testRunWithoutRequiredArgsReturnsNonZero() {
        assertEquals(LookUp.exeWithStatus(new String[]{"-run"}), 1);
        assertEquals(LookUp.exeWithStatus(new String[]{"-run", "-project_location", "Projects"}), 1);
        assertEquals(LookUp.exeWithStatus(new String[]{"-run", "-project_location", "Projects", "-release", "R1"}), 1);
    }
}
