package com.sansebatech.xt5control;

import org.junit.Test;
import static org.junit.Assert.*;

public class Xt5LowPowerTest {
    @Test
    public void normalModeKeepsOneHertzGps() {
        assertEquals(1000L, Xt5LowPower.gpsIntervalMs(false, true));
        assertEquals(1000L, Xt5LowPower.gpsIntervalMs(false, false));
        assertEquals(1.5f, Xt5LowPower.gpsDistanceM(false, false), 0.01f);
        assertEquals(4000L, Xt5LowPower.networkIntervalMs(false, false));
    }

    @Test
    public void lowPowerSlowsGpsWhenStoppedAndWhenMoving() {
        assertEquals(1500L, Xt5LowPower.gpsIntervalMs(true, true));
        assertEquals(5000L, Xt5LowPower.gpsIntervalMs(true, false));
        assertEquals(2.5f, Xt5LowPower.gpsDistanceM(true, true), 0.01f);
        assertEquals(6f, Xt5LowPower.gpsDistanceM(true, false), 0.01f);
        assertEquals(8000L, Xt5LowPower.networkIntervalMs(true, true));
        assertEquals(15000L, Xt5LowPower.networkIntervalMs(true, false));
        assertEquals(25f, Xt5LowPower.networkDistanceM(true, false), 0.01f);
    }

    @Test
    public void bleScanIsLowPowerOnlyWhenIdleAndEnabled() {
        assertFalse(Xt5LowPower.useLowPowerBleScan(false, false));
        assertFalse(Xt5LowPower.useLowPowerBleScan(true, true));
        assertTrue(Xt5LowPower.useLowPowerBleScan(true, false));
    }
}
