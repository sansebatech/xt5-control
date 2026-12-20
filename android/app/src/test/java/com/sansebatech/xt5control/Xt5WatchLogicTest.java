package com.sansebatech.xt5control;

import java.util.List;
import org.junit.Test;
import static org.junit.Assert.*;

public class Xt5WatchLogicTest {
    @Test
    public void unlockFiresOnlyOnLockedToUnlockedTransition() {
        Xt5WatchLogic logic = new Xt5WatchLogic();
        assertTrue(logic.onSample(1000, true, true, true, 53.9, 99, -70, 1000, true, true, false, false, 12, 0.3, -88).isEmpty());
        List<String> events = logic.onSample(3000, true, true, false, 53.9, 99, -70, 3000, true, true, false, false, 12, 0.3, -88);
        assertEquals(1, events.size());
        assertEquals(Xt5WatchLogic.EVENT_UNLOCKED, events.get(0));
        // Al seguir desbloqueado no vuelve a avisar.
        assertTrue(logic.onSample(5000, true, true, false, 53.9, 99, -70, 5000, true, true, false, false, 12, 0.3, -88).isEmpty());
    }

    @Test
    public void disconnectFiresAfterConfiguredDelayAndRearmsOnReconnect() {
        Xt5WatchLogic logic = new Xt5WatchLogic();
        assertTrue(logic.onSample(1000, true, true, true, 53.9, 99, -70, 1000, false, true, false, false, 10, 0.3, -88).isEmpty());
        assertTrue(logic.onSample(5000, false, false, true, 53.9, 99, 0, 0, false, true, false, false, 10, 0.3, -88).isEmpty());
        assertTrue(logic.onSample(14000, false, false, true, 53.9, 99, 0, 0, false, true, false, false, 10, 0.3, -88).isEmpty());
        List<String> events = logic.onSample(15000, false, false, true, 53.9, 99, 0, 0, false, true, false, false, 10, 0.3, -88);
        assertEquals(1, events.size());
        assertEquals(Xt5WatchLogic.EVENT_DISCONNECTED, events.get(0));
        assertTrue(logic.onSample(18000, false, false, true, 53.9, 99, 0, 0, false, true, false, false, 10, 0.3, -88).isEmpty());
        // Reconecta y se vuelve a perder: avisa de nuevo
        assertTrue(logic.onSample(20000, true, true, true, 53.9, 99, -70, 20000, false, true, false, false, 10, 0.3, -88).isEmpty());
        assertTrue(logic.onSample(22000, false, false, true, 53.9, 99, 0, 0, false, true, false, false, 10, 0.3, -88).isEmpty());
        List<String> again = logic.onSample(32000, false, false, true, 53.9, 99, 0, 0, false, true, false, false, 10, 0.3, -88);
        assertEquals(1, again.size());
        assertEquals(Xt5WatchLogic.EVENT_DISCONNECTED, again.get(0));
    }

    @Test
    public void voltageSagFiresOnceWithCooldown() {
        Xt5WatchLogic logic = new Xt5WatchLogic();
        assertTrue(logic.onSample(1000, true, true, true, 53.9, 99, -70, 1000, false, false, true, false, 12, 0.3, -88).isEmpty());
        assertTrue(logic.onSample(3000, true, true, true, 53.8, 99, -70, 3000, false, false, true, false, 12, 0.3, -88).isEmpty());
        List<String> events = logic.onSample(5000, true, true, true, 53.5, 98, -70, 5000, false, false, true, false, 12, 0.3, -88);
        assertEquals(1, events.size());
        assertEquals(Xt5WatchLogic.EVENT_VOLTAGE, events.get(0));
        // Dentro del cooldown no repite
        assertTrue(logic.onSample(8000, true, true, true, 53.5, 97, -70, 8000, false, false, true, false, 12, 0.3, -88).isEmpty());
    }

    @Test
    public void batteryDropWhileLockedCountsAsPossibleAlarm() {
        Xt5WatchLogic logic = new Xt5WatchLogic();
        assertTrue(logic.onSample(1000, true, true, true, 0, 99, -70, 1000, false, false, true, false, 12, 0.3, -88).isEmpty());
        List<String> events = logic.onSample(3000, true, true, true, 0, 94, -70, 3000, false, false, true, false, 12, 0.3, -88);
        assertEquals(1, events.size());
        assertEquals(Xt5WatchLogic.EVENT_VOLTAGE, events.get(0));
    }

    @Test
    public void rssiWeakFiresAfterHoldAndOnlyWhenEnabled() {
        Xt5WatchLogic logic = new Xt5WatchLogic();
        assertTrue(logic.onSample(1000, true, true, true, 53.9, 99, -95, 1000, false, false, false, true, 12, 0.3, -88).isEmpty());
        assertTrue(logic.onSample(8000, true, true, true, 53.9, 99, -95, 8000, false, false, false, true, 12, 0.3, -88).isEmpty());
        List<String> events = logic.onSample(14000, true, true, true, 53.9, 99, -95, 14000, false, false, false, true, 12, 0.3, -88);
        assertEquals(1, events.size());
        assertEquals(Xt5WatchLogic.EVENT_RSSI, events.get(0));
        // Deshabilitado no avisa
        Xt5WatchLogic off = new Xt5WatchLogic();
        off.onSample(1000, true, true, true, 53.9, 99, -95, 1000, false, false, false, false, 12, 0.3, -88);
        assertTrue(off.onSample(20000, true, true, true, 53.9, 99, -95, 20000, false, false, false, false, 12, 0.3, -88).isEmpty());
    }
}
