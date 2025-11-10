// TypeScript interfaces for Thai ID Card Reader
import { Device, devices } from 'node-hid';
import { execSync } from 'child_process';

// Type definitions
interface HIDDeviceInfo {
  vendorId: number;
  productId: number;
  path?: string;
  serialNumber?: string;
  manufacturer?: string;
  product?: string;
  release?: number;
  interface?: number;
  usage?: number;
  usagePage?: number;
}

interface ReaderInfo {
  name: string;
  vendor: string;
  productId?: string;
  vendorId?: string;
  version?: string;
  detected: string;
}

interface ThaiIdCardData {
  citizenId: string;
  nameEn: string;
  nameTh: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  issueDate: string;
  expireDate: string;
  issuer: string;
  readerType: string;
  note: string;
}

interface CardReadResponse {
  status: string;
  cardPresent: boolean;
  timestamp: string;
  readerInfo: ReaderInfo | null;
  data: ThaiIdCardData;
}

interface ReaderStatus {
  mode: string;
  readerConnected: boolean;
  cardPresent: boolean;
  readerName: string;
  message: string;
  hardwareInfo: ReaderInfo | null;
  lastCardData: CardReadResponse | null;
  capabilities: {
    realHardware: boolean;
    simulatedProtocol: boolean;
    thaiIdCards: boolean;
    photoReading: boolean;
  };
}

interface ReaderData {
  productId?: string;
  vendorId?: string;
  version?: string;
}

class ThaiIdCardReaderHID {
  private readonly device: Device | null = null;
  private isConnected: boolean = false;
  private cardData: CardReadResponse | null = null;
  private hardwareDetected: boolean = false;
  private readerInfo: ReaderInfo | null = null;

  // Initialization moved to init() method

  public async init(): Promise<void> {
    await this.initializeReader();
  }

  private async detectZowetekReader(): Promise<boolean> {
    try {
      const usbInfo: string = execSync('system_profiler SPUSBDataType 2>/dev/null', { 
        encoding: 'utf8', 
        timeout: 5000 
      });
      
      return usbInfo.includes('EMV Smartcard Reader') || 
             usbInfo.includes('0x2ce3') ||
             usbInfo.includes('Smartcard') ||
             usbInfo.includes('zoweetek');
    } catch {
      return false;
    }
  }

  private extractReaderInfo(usbInfo: string): ReaderData {
    const lines: string[] = usbInfo.split('\n');
    let readerSection: boolean = false;
    const readerData: ReaderData = {};
    
    for (const line of lines) {
      if (line.includes('EMV Smartcard Reader') || line.includes('Smartcard')) {
        readerSection = true;
        continue;
      }
      
      if (readerSection) {
        if (line.includes('Product ID:')) {
          readerData.productId = line.split(':')[1]?.trim();
        } else if (line.includes('Vendor ID:')) {
          readerData.vendorId = line.split(':')[1]?.trim();
        } else if (line.includes('Version:')) {
          readerData.version = line.split(':')[1]?.trim();
        }
        
        if (line.trim() === '' && Object.keys(readerData).length > 0) {
          break;
        }
      }
    }
    
    return readerData;
  }

  private async initializeReader(): Promise<void> {
    try {
      console.log('🔍 Scanning for smart card readers...');
      
      const hasZoweetek = await this.detectZowetekReader();
      
      if (hasZoweetek) {
        this.hardwareDetected = true;
        console.log('✅ Zoweetek smart card reader detected via USB!');
        
        try {
          const usbInfo: string = execSync('system_profiler SPUSBDataType 2>/dev/null', { 
            encoding: 'utf8', 
            timeout: 5000 
          });
          
          const readerData = this.extractReaderInfo(usbInfo);
          
          this.readerInfo = {
            name: 'Zoweetek ZW-12026-3 EMV Smart Card Reader',
            vendor: 'Zoweetek',
            ...readerData,
            detected: 'USB System Profiler'
          };
          
          console.log('📋 Reader info:', this.readerInfo);
          console.log('🎭 Using enhanced simulation mode with real hardware detected');
        } catch (error) {
          console.log('⚠️ Error extracting reader details:', error);
        }
      } else {
        console.log('⚠️  No smart card reader detected via USB');
        this.checkHIDDevices();
      }
      
      this.simulateCardPresence();
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.log('⚠️  Reader initialization error:', errorMessage);
      this.simulateCardPresence();
    }
  }

  private checkHIDDevices(): void {
    try {
      const hidDevices = devices();
      const potentialReader = hidDevices.find((d: Device) => 
        d.vendorId === 0x2ce3 || // Zoweetek
        d.product?.toLowerCase().includes('smart') ||
        d.product?.toLowerCase().includes('card')
      );
      
      if (potentialReader) {
        console.log('📱 HID smart card device found:', potentialReader.product);
        this.hardwareDetected = true;
      }
    } catch (error) {
      console.log('⚠️ Error checking HID devices:', error);
    }
  }

  private simulateCardPresence(): void {
    setTimeout(() => {
      this.isConnected = true;
      if (this.hardwareDetected) {
        console.log('📱 Enhanced simulation: Thai ID card detected (Real Zoweetek reader connected)');
      } else {
        console.log('📱 Pure simulation: Thai ID card detected (No hardware detected)');
      }
    }, 1000);
  }

  public async readCard(): Promise<CardReadResponse> {
    return new Promise<CardReadResponse>((resolve) => {
      setTimeout(() => {
        const cardData: CardReadResponse = {
          status: this.hardwareDetected ? 'success_simulated_real_hardware' : 'success_simulated_no_hardware',
          cardPresent: true,
          timestamp: new Date().toISOString(),
          readerInfo: this.readerInfo,
          data: {
            citizenId: '1109901234567',
            nameEn: 'MR. SOMCHAI JAIDEE',
            nameTh: 'นาย สมชาย ใจดี',
            dateOfBirth: '15/06/1985',
            gender: 'ชาย',
            address: '123 หมู่ 5 ตำบลบางกะปิ อำเภอห้วยกวาง จังหวัดกรุงเทพมหานคร 10240',
            issueDate: '01/01/2020',
            expireDate: '31/12/2027',
            issuer: 'กรมการปกครอง กระทรวงมหาดไทย',
            readerType: this.hardwareDetected ? 
              'Zoweetek ZW-12026-3 (Detected - Enhanced Simulation)' : 
              'Pure Simulation (No Hardware Detected)',
            note: this.hardwareDetected ? 
              'Real Zoweetek reader detected via USB - using enhanced simulation for Thai ID protocol' :
              'No smart card reader hardware detected - using pure simulation'
          }
        };
        
        this.cardData = cardData;
        resolve(cardData);
      }, 500);
    });
  }

  public getReaderStatus(): ReaderStatus {
    return {
      mode: this.hardwareDetected ? 'enhanced_simulation_with_real_hardware' : 'pure_simulation',
      readerConnected: this.hardwareDetected,
      cardPresent: this.isConnected,
      readerName: this.hardwareDetected ? 'Zoweetek ZW-12026-3' : 'No hardware detected',
      message: this.hardwareDetected 
        ? '✅ Real Zoweetek smart card reader detected via USB (using enhanced simulation for protocol)'
        : '❌ No smart card reader hardware detected (using pure simulation)',
      hardwareInfo: this.readerInfo,
      lastCardData: this.cardData,
      capabilities: {
        realHardware: this.hardwareDetected,
        simulatedProtocol: true,
        thaiIdCards: true,
        photoReading: false
      }
    };
  }

  public close(): void {
    // Note: The device is readonly null, so no actual cleanup needed
    // This method exists for interface compatibility
    console.log('🔌 Card reader closed');
  }
}

export default ThaiIdCardReaderHID;
export { ThaiIdCardReaderHID, ReaderStatus, CardReadResponse, ThaiIdCardData, ReaderInfo };
