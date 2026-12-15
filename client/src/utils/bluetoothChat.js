// Nordic UART Service (NUS) UUIDs — widely supported by BLE chat peripherals & mobile bridges
const NUS_SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const NUS_RX_CHAR_UUID = '6e400002-b5a3-f393-e0a9-e50e24dcca9e'; // Write
const NUS_TX_CHAR_UUID = '6e400003-b5a3-f393-e0a9-e50e24dcca9e'; // Notify

export function isWebBluetoothSupported() {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export async function connectBluetoothChat(onMessage, onDisconnect) {
  if (!isWebBluetoothSupported()) {
    throw new Error('Web Bluetooth is not supported in this browser. Use Chrome or Edge.');
  }

  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: [NUS_SERVICE_UUID],
  });

  device.addEventListener('gattserverdisconnected', () => {
    onDisconnect?.();
  });

  const server = await device.gatt.connect();
  const service = await server.getPrimaryService(NUS_SERVICE_UUID);
  const rxChar = await service.getCharacteristic(NUS_RX_CHAR_UUID);
  const txChar = await service.getCharacteristic(NUS_TX_CHAR_UUID);

  await txChar.startNotifications();
  const decoder = new TextDecoder();
  txChar.addEventListener('characteristicvaluechanged', (event) => {
    const text = decoder.decode(event.target.value);
    if (text) onMessage?.(text);
  });

  const encoder = new TextEncoder();
  return {
    deviceName: device.name || 'Bluetooth Peer',
    async send(text) {
      const data = encoder.encode(text);
      await rxChar.writeValue(data);
    },
    disconnect() {
      if (device.gatt.connected) {
        device.gatt.disconnect();
      }
    },
  };
}
