import { useState } from 'react'

// Minimal WebUSB type declaration
// Define a minimal type for USBDevice
interface USBDevice {
  open: () => Promise<void>;
  selectConfiguration: (configurationValue: number) => Promise<void>;
  claimInterface: (interfaceNumber: number) => Promise<void>;
  configuration: USBConfiguration | null;
  // Add more properties/methods as needed
}

// Minimal USBConfiguration type declaration
interface USBConfiguration {
  configurationValue: number;
}
interface USB {
  requestDevice(options: { filters: Array<{ vendorId: number; productId?: number }> }): Promise<USBDevice>;
}
interface NavigatorWithUSB extends Navigator {
  usb: USB;
}
import './App.css'

function App() {
  const isWebUSBSupported = 'usb' in (navigator as NavigatorWithUSB);

  // Zoweetek ZW-12026-3 USB IDs (commonly: vendorId: 0x2ce3, productId: 0x9563)
  // Please verify these IDs for your device. Adjust if needed.
  const ZOWEETEK_VENDOR_ID = 0x2ce3;
  const ZOWEETEK_PRODUCT_ID = 0x9563;

  const [usbStatus, setUsbStatus] = useState<string>("");
  const [cardData, setCardData] = useState<string>("");
  const [readerStatus, setReaderStatus] = useState<string>("");

  const requestSmartCardReader = async () => {
    try {
      const device = await (navigator as NavigatorWithUSB).usb.requestDevice({
        filters: [{ vendorId: ZOWEETEK_VENDOR_ID, productId: ZOWEETEK_PRODUCT_ID }]
      });
      await device.open();
      // You may need to select configuration and claim interface
      if (device.configuration === null) {
        await device.selectConfiguration(1);
      }
      await device.claimInterface(0);
      setUsbStatus("Device connected! Ready to communicate.");
      // You can now send/receive data using device.transferIn/transferOut
    } catch (err) {
      if (err instanceof Error) {
        setUsbStatus("Error: " + err.message);
      } else {
        setUsbStatus("Unknown error occurred.");
      }
    }
  };

  const fetchCardData = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/card/read');
      const data = await response.json();
      setCardData(JSON.stringify(data, null, 2));
    } catch (err) {
      if (err instanceof Error) {
        setCardData('Error fetching card data: ' + err.message);
      } else {
        setCardData('Error fetching card data');
      }
    }
  };

  const checkReaderStatus = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/reader/status');
      const data = await response.json();
      setReaderStatus(JSON.stringify(data, null, 2));
    } catch (err) {
      if (err instanceof Error) {
        setReaderStatus('Error checking reader status: ' + err.message);
      } else {
        setReaderStatus('Error checking reader status');
      }
    }
  };

  return (
    <>
      <div>
        <h1>Thai ID Card Reader</h1>
      </div>
      <div className="card">
        <h2>WebUSB Checker</h2>
        <p>
          {isWebUSBSupported
            ? '✅ WebUSB is supported in your browser.'
            : '❌ WebUSB is NOT supported in your browser.'}
        </p>
      </div>
      <div className="card">
        <h2>Connect Zoweetek Smart Card Reader</h2>
        <button onClick={requestSmartCardReader} disabled={!isWebUSBSupported}>
          Connect Smart Card Reader (WebUSB)
        </button>
        {usbStatus && <p style={{color: usbStatus.includes('Error') ? 'red' : 'green'}}>{usbStatus}</p>}
      </div>
      <div className="card">
        <h2>📇 Read Smart Card Data (Backend)</h2>
        <button onClick={fetchCardData} style={{backgroundColor: '#4CAF50', color: 'white', padding: '10px 20px', border: 'none', borderRadius: '5px', cursor: 'pointer', marginRight: '10px'}}>
          Read Card from Backend
        </button>
        <button onClick={checkReaderStatus} style={{backgroundColor: '#2196F3', color: 'white', padding: '10px 20px', border: 'none', borderRadius: '5px', cursor: 'pointer'}}>
          Check Reader Status
        </button>
        {readerStatus && (
          <div style={{marginTop: '15px'}}>
            <h3>Reader Status:</h3>
            <pre style={{backgroundColor: '#e3f2fd', padding: '15px', borderRadius: '5px', textAlign: 'left', overflow: 'auto', color: '#333333', fontSize: '14px', fontFamily: 'monospace'}}>{readerStatus}</pre>
          </div>
        )}
        {cardData && (
          <div style={{marginTop: '15px'}}>
            <h3>Card Data:</h3>
            <pre style={{backgroundColor: '#f5f5f5', padding: '15px', borderRadius: '5px', textAlign: 'left', overflow: 'auto', color: '#333333', fontSize: '14px', fontFamily: 'monospace'}}>{cardData}</pre>
          </div>
        )}
      </div>
    </>
  );
}

export default App
