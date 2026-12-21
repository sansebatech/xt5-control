package com.sansebatech.xt5control;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import androidx.core.content.ContextCompat;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Cliente BLE único del EROBOT (servicio FF60, notificaciones FF61).
 * Vive en un singleton para que tanto la UI como el servicio de viaje puedan usarlo.
 */
public final class Xt5BleClient {
    public interface Listener {
        void onFrames(List<int[]> frames);
        void onStatus(String status, String deviceName, String error);
    }

    private static final UUID SERVICE_UUID = UUID.fromString("0000ff60-0000-1000-8000-00805f9b34fb");
    private static final UUID NOTIFY_UUID = UUID.fromString("0000ff61-0000-1000-8000-00805f9b34fb");
    private static final UUID CCCD_UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private static final String EROBOT_PREFIX = "EROBOT";
    private static final int MAX_RX_BUFFER = 4096;
    private static final int RX_KEEP = 2048;
    private static final long RECONNECT_BASE_MS = 2000;
    private static final long RECONNECT_MAX_MS = 15000;

    private static Xt5BleClient instance;

    public static synchronized Xt5BleClient get(Context context) {
        if (instance == null) {
            instance = new Xt5BleClient(context.getApplicationContext());
        }
        return instance;
    }

    private final Context appContext;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final CopyOnWriteArrayList<Listener> listeners = new CopyOnWriteArrayList<>();
    private final List<Integer> rxBuffer = new ArrayList<>();

    private BluetoothAdapter adapter;
    private BluetoothLeScanner scanner;
    private BluetoothGatt gatt;
    private BluetoothGattCharacteristic notifyChar;
    private String deviceName = null;
    private String status = "disconnected";
    private String error = null;
    private boolean scanning = false;
    private boolean connecting = false;
    private boolean keepAlive = false;
    private boolean wantConnected = false;
    private boolean scanAll = false;
    private Runnable scanTimeout;
    private Runnable reconnectRunnable;
    private long reconnectDelayMs = RECONNECT_BASE_MS;
    private boolean lowPower = false;
    private boolean tripActive = false;

    private Xt5BleClient(Context context) {
        this.appContext = context;
        BluetoothManager manager = (BluetoothManager) context.getSystemService(Context.BLUETOOTH_SERVICE);
        if (manager != null) {
            adapter = manager.getAdapter();
        }
    }

    public void addListener(Listener listener) {
        if (!listeners.contains(listener)) listeners.add(listener);
        mainHandler.post(() -> listener.onStatus(status, deviceName, error));
    }

    public void removeListener(Listener listener) {
        listeners.remove(listener);
    }

    public String getStatus() {
        return status;
    }

    public String getDeviceName() {
        return deviceName;
    }

    public boolean hasBluetooth() {
        return adapter != null;
    }

    public boolean isBluetoothEnabled() {
        return adapter != null && adapter.isEnabled();
    }

    private boolean hasBlePermissions() {
        boolean scan;
        boolean connect;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            scan = ContextCompat.checkSelfPermission(appContext, Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED;
            connect = ContextCompat.checkSelfPermission(appContext, Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
        } else {
            scan = ContextCompat.checkSelfPermission(appContext, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            connect = ContextCompat.checkSelfPermission(appContext, Manifest.permission.BLUETOOTH) == PackageManager.PERMISSION_GRANTED;
        }
        return scan && connect;
    }

    private void setStatus(String newStatus, String newError) {
        status = newStatus;
        error = newError;
        if (!"error".equals(newStatus) && newError == null) {
            // conservar error sólo cuando corresponde
        }
        final String s = newStatus;
        final String d = deviceName;
        final String e = newError;
        mainHandler.post(() -> {
            for (Listener l : listeners) l.onStatus(s, d, e);
        });
    }

    public void connect(boolean scanAllDevices) {
        wantConnected = true;
        keepAlive = true;
        scanAll = scanAllDevices;
        if (adapter == null) {
            setStatus("error", "Este teléfono no tiene Bluetooth LE.");
            return;
        }
        if (!hasBlePermissions()) {
            setStatus("error", "Faltan permisos de Bluetooth y ubicación.");
            return;
        }
        if (!adapter.isEnabled()) {
            setStatus("error", "Activá Bluetooth para conectar el EROBOT.");
            return;
        }
        error = null;
        reconnectDelayMs = RECONNECT_BASE_MS;
        closeGatt();
        cancelReconnect();
        startScan();
    }

    public void disconnect() {
        wantConnected = false;
        keepAlive = false;
        reconnectDelayMs = RECONNECT_BASE_MS;
        cancelScan();
        cancelReconnect();
        closeGatt();
        deviceName = null;
        Xt5Telemetry.saveLast(appContext);
        Xt5Telemetry.reset();
        setStatus("disconnected", null);
    }

    /** El servicio de viaje pide que la conexión se mantenga y reconecte sola. */
    /** Activa el escaneo BLE de bajo consumo cuando no hay viaje en curso. */
    public void setLowPower(boolean enabled) {
        if (lowPower == enabled) return;
        lowPower = enabled;
        if (scanning) {
            cancelScan();
            startScan();
        }
    }

    /** El servicio de viaje marca viaje activo para escanear a maxima frecuencia. */
    public void setTripActive(boolean active) {
        if (tripActive == active) return;
        tripActive = active;
        if (scanning) {
            cancelScan();
            startScan();
        }
    }

    public void setKeepAlive(boolean keep) {
        keepAlive = keep;
        if (keep) {
            wantConnected = true;
            if (!"connected".equals(status) && !scanning && !connecting) {
                connect(false);
            }
        } else {
            cancelReconnect();
        }
    }

    /** Lee el RSSI actual de la conexion (lo usa la vigilancia experimental). */
    public boolean readRemoteRssi() {
        if (gatt == null || !"connected".equals(status)) return false;
        try {
            return gatt.readRemoteRssi();
        } catch (Exception ex) {
            return false;
        }
    }

    /** Corta un escaneo o intento de conexion que ya no se necesita. */
    public void stopIdleActivity() {
        if ("connected".equals(status)) return;
        cancelScan();
        cancelReconnect();
        connecting = false;
        closeGatt();
        setStatus("disconnected", null);
    }

    private void startScan() {
        cancelScan();
        if (adapter == null || !adapter.isEnabled()) {
            setStatus("error", "Activá Bluetooth para conectar el EROBOT.");
            return;
        }
        scanner = adapter.getBluetoothLeScanner();
        if (scanner == null) {
            setStatus("error", "No se pudo iniciar el escáner Bluetooth.");
            return;
        }
        scanning = true;
        deviceName = null;
        setStatus("scanning", null);
        try {
            int scanMode = Xt5LowPower.useLowPowerBleScan(lowPower, tripActive)
                ? ScanSettings.SCAN_MODE_LOW_POWER
                : ScanSettings.SCAN_MODE_LOW_LATENCY;
            ScanSettings settings = new ScanSettings.Builder()
                .setScanMode(scanMode)
                .build();
            scanner.startScan(null, settings, scanCallback);
        } catch (Exception ex) {
            scanning = false;
            setStatus("error", "No se pudo iniciar la búsqueda: " + ex.getMessage());
            return;
        }
        scanTimeout = () -> {
            if (scanning) {
                cancelScan();
                if (keepAlive && wantConnected) {
                    // Reintento automático con espera creciente mientras el usuario quiera estar conectado.
                    setStatus("reconnecting", null);
                    scheduleReconnect();
                } else {
                    setStatus("error", "No se encontró el EROBOT. Revisá que el scooter esté encendido y cerca.");
                }
            }
        };
        mainHandler.postDelayed(scanTimeout, 14000);
    }

    private void cancelScan() {
        if (scanTimeout != null) {
            mainHandler.removeCallbacks(scanTimeout);
            scanTimeout = null;
        }
        if (scanning && scanner != null && adapter != null && adapter.isEnabled()) {
            try {
                scanner.stopScan(scanCallback);
            } catch (Exception ignored) {}
        }
        scanning = false;
    }

    private final ScanCallback scanCallback = new ScanCallback() {
        @Override
        public void onScanResult(int callbackType, ScanResult result) {
            if (!scanning || result == null || result.getDevice() == null) return;
            BluetoothDevice device = result.getDevice();
            String name = null;
            try {
                if (result.getScanRecord() != null) name = result.getScanRecord().getDeviceName();
                if (name == null) name = device.getName();
            } catch (Exception ignored) {}
            boolean match = name != null && name.toUpperCase().startsWith(EROBOT_PREFIX);
            if (!match && scanAll && scanning && name != null && !name.isEmpty()) {
                match = true;
            }
            if (!match) return;
            cancelScan();
            deviceName = name;
            connectToDevice(device);
        }

        @Override
        public void onScanFailed(int errorCode) {
            scanning = false;
            setStatus("error", "La búsqueda Bluetooth falló (código " + errorCode + ").");
        }
    };

    private void connectToDevice(BluetoothDevice device) {
        cancelReconnect();
        closeGatt();
        connecting = true;
        setStatus("connecting", null);
        try {
            gatt = device.connectGatt(appContext, false, gattCallback, BluetoothDevice.TRANSPORT_LE);
        } catch (Exception ex) {
            connecting = false;
            setStatus("error", "No se pudo conectar: " + ex.getMessage());
            scheduleReconnect();
        }
    }

    private void closeGatt() {
        connecting = false;
        notifyChar = null;
        if (gatt != null) {
            try {
                gatt.disconnect();
            } catch (Exception ignored) {}
            try {
                gatt.close();
            } catch (Exception ignored) {}
            gatt = null;
        }
    }

    private void cancelReconnect() {
        if (reconnectRunnable != null) {
            mainHandler.removeCallbacks(reconnectRunnable);
            reconnectRunnable = null;
        }
    }

    private void scheduleReconnect() {
        if (!keepAlive || !wantConnected) return;
        cancelReconnect();
        final long delay = reconnectDelayMs;
        reconnectDelayMs = Math.min(RECONNECT_MAX_MS, reconnectDelayMs * 2);
        if (!"reconnecting".equals(status)) setStatus("reconnecting", null);
        reconnectRunnable = () -> {
            reconnectRunnable = null;
            if (keepAlive && wantConnected && !"connected".equals(status) && !scanning) {
                if (adapter != null && adapter.isEnabled() && hasBlePermissions()) {
                    startScan();
                } else {
                    setStatus("disconnected", null);
                }
            }
        };
        mainHandler.postDelayed(reconnectRunnable, delay);
    }

    private final BluetoothGattCallback gattCallback = new BluetoothGattCallback() {
        @Override
        public void onConnectionStateChange(BluetoothGatt g, int statusCode, int newState) {
            if (g != gatt) return;
            if (statusCode == BluetoothGatt.GATT_SUCCESS && newState == BluetoothProfile.STATE_CONNECTED) {
                connecting = true;
                setStatus("connecting", null);
                mainHandler.postDelayed(() -> {
                    if (gatt != null) {
                        try {
                            gatt.discoverServices();
                        } catch (Exception ex) {
                            setStatus("error", "No se pudieron leer los servicios Bluetooth.");
                        }
                    }
                }, 300);
            } else if (newState == BluetoothProfile.STATE_DISCONNECTED || statusCode != BluetoothGatt.GATT_SUCCESS) {
                boolean wasConnected = "connected".equals(status);
                closeGatt();
                if (wasConnected) {
                    Xt5Telemetry.saveLast(appContext);
                    Xt5Telemetry.updatedAt = System.currentTimeMillis();
                }
                if (keepAlive && wantConnected) {
                    setStatus("reconnecting", null);
                    scheduleReconnect();
                } else {
                    setStatus("disconnected", null);
                }
            }
        }

        @Override
        public void onServicesDiscovered(BluetoothGatt g, int statusCode) {
            if (g != gatt) return;
            if (statusCode != BluetoothGatt.GATT_SUCCESS) {
                failConnection("No se pudieron descubrir los servicios del EROBOT.");
                return;
            }
            BluetoothGattService service = g.getService(SERVICE_UUID);
            if (service == null) {
                failConnection("El dispositivo no expone el servicio del EROBOT.");
                return;
            }
            BluetoothGattCharacteristic ch = service.getCharacteristic(NOTIFY_UUID);
            if (ch == null) {
                failConnection("El EROBOT no tiene la característica de datos.");
                return;
            }
            notifyChar = ch;
            try {
                g.setCharacteristicNotification(ch, true);
                BluetoothGattDescriptor cccd = ch.getDescriptor(CCCD_UUID);
                if (cccd != null) {
                    cccd.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
                    g.writeDescriptor(cccd);
                } else {
                    connecting = false;
                    reconnectDelayMs = RECONNECT_BASE_MS;
                    setStatus("connected", null);
                }
            } catch (Exception ex) {
                failConnection("No se pudo activar la lectura de datos: " + ex.getMessage());
            }
        }

        @Override
        public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor descriptor, int statusCode) {
            if (g != gatt) return;
            if (statusCode == BluetoothGatt.GATT_SUCCESS) {
                connecting = false;
                error = null;
                reconnectDelayMs = RECONNECT_BASE_MS;
                setStatus("connected", null);
            } else {
                failConnection("El EROBOT rechazó la suscripción de datos.");
            }
        }

        @SuppressWarnings("deprecation")
        @Override
        public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic characteristic) {
            if (g != gatt || characteristic == null) return;
            byte[] value = characteristic.getValue();
            if (value != null) handleNotification(value);
        }

        @Override
        public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic characteristic, byte[] value) {
            if (g != gatt || characteristic == null || value == null) return;
            handleNotification(value);
        }

        @Override
        public void onReadRemoteRssi(BluetoothGatt g, int rssi, int statusCode) {
            if (g != gatt || statusCode != BluetoothGatt.GATT_SUCCESS) return;
            Xt5Telemetry.rssiDbm = rssi;
            Xt5Telemetry.rssiAt = System.currentTimeMillis();
        }
    };

    private void failConnection(String message) {
        connecting = false;
        closeGatt();
        if (keepAlive && wantConnected) {
            setStatus("reconnecting", message);
            scheduleReconnect();
        } else {
            setStatus("error", message);
        }
    }

    private synchronized void handleNotification(byte[] value) {
        for (byte b : value) {
            rxBuffer.add(b & 0xff);
        }
        if (rxBuffer.size() > MAX_RX_BUFFER) {
            rxBuffer.subList(0, rxBuffer.size() - RX_KEEP).clear();
        }

        List<int[]> frames = extractFrames(rxBuffer);
        if (frames.isEmpty()) return;
        for (int[] frame : frames) {
            Xt5Telemetry.ingestFrame(frame);
        }
        final List<int[]> out = frames;
        mainHandler.post(() -> {
            for (Listener l : listeners) l.onFrames(out);
        });
    }

    private static int crc16Modbus(int[] bytes) {
        int crc = 0xffff;
        for (int b : bytes) {
            crc ^= (b & 0xff);
            for (int j = 0; j < 8; j += 1) {
                crc = (crc & 1) != 0 ? (crc >>> 1) ^ 0xa001 : (crc >>> 1);
            }
        }
        return crc & 0xffff;
    }

    private static boolean verifyFrame(int[] frame) {
        int n = frame.length;
        if (n < 9) return false;
        if ((frame[0] & 0xff) != 0x1a || (frame[1] & 0xff) != 0xa1) return false;
        if ((frame[n - 2] & 0xff) != 0x1f || (frame[n - 1] & 0xff) != 0xf1) return false;
        int expected = ((frame[n - 4] & 0xff) << 8) | (frame[n - 3] & 0xff);
        int[] body = new int[n - 6];
        for (int i = 0; i < body.length; i += 1) body[i] = frame[i + 2] & 0xff;
        return crc16Modbus(body) == expected;
    }

    private static List<int[]> extractFrames(List<Integer> buf) {
        List<int[]> frames = new ArrayList<>();
        while (buf.size() >= 10) {
            int start = -1;
            for (int i = 0; i < buf.size() - 1; i += 1) {
                if ((buf.get(i) & 0xff) == 0x1a && (buf.get(i + 1) & 0xff) == 0xa1) {
                    start = i;
                    break;
                }
            }
            if (start < 0) {
                buf.subList(0, Math.max(0, buf.size() - 1)).clear();
                break;
            }
            if (start > 0) buf.subList(0, start).clear();

            int end = -1;
            for (int i = 2; i < buf.size() - 1; i += 1) {
                if ((buf.get(i) & 0xff) == 0x1f && (buf.get(i + 1) & 0xff) == 0xf1) {
                    end = i + 2;
                    break;
                }
            }
            if (end < 0) break;

            int[] candidate = new int[end];
            for (int i = 0; i < end; i += 1) candidate[i] = buf.get(i) & 0xff;
            if (verifyFrame(candidate)) {
                frames.add(candidate);
                buf.subList(0, end).clear();
            } else {
                buf.remove(0);
            }
        }
        return frames;
    }
}
