// Real Thai ID Card Reader using PC/SC protocol
import { execSync } from 'child_process';

// PC/SC imports (with fallback for compilation)
let pcsclite: any = null;

try {
  pcsclite = require('@pokusew/pcsclite');
} catch {
  // PC/SC library not available - will use simulation mode
}

// Thai ID Card APDU Commands - Working format that successfully read citizen ID
const THAI_ID_COMMANDS = {
  SELECT_APPLET: Buffer.from([0x00, 0xA4, 0x04, 0x00, 0x08, 0xA0, 0x00, 0x00, 0x00, 0x54, 0x48, 0x00, 0x01]),
  GET_RESPONSE: Buffer.from([0x00, 0xC0, 0x00, 0x00]),
  // READ BINARY commands - Working format that read citizen ID
  READ_CID: Buffer.from([0x80, 0xB0, 0x00, 0x04, 0x02, 0x00, 0x0D]),            // Citizen ID: 13 bytes at 0x0004
  READ_NAME_TH: Buffer.from([0x80, 0xB0, 0x00, 0x11, 0x02, 0x00, 0x64]),        // Thai Name: 100 bytes at 0x0011
  READ_NAME_EN: Buffer.from([0x80, 0xB0, 0x00, 0x75, 0x02, 0x00, 0x64]),        // English Name: 100 bytes at 0x0075
  READ_BIRTH: Buffer.from([0x80, 0xB0, 0x00, 0xD9, 0x02, 0x00, 0x08]),          // Date of Birth: 8 bytes at 0x00D9
  READ_GENDER: Buffer.from([0x80, 0xB0, 0x00, 0xE1, 0x02, 0x00, 0x01]),         // Gender: 1 byte at 0x00E1
  READ_ISSUER: Buffer.from([0x80, 0xB0, 0x00, 0xF6, 0x02, 0x00, 0x64]),         // Card Issuer: 100 bytes at 0x00F6
  READ_ISSUE_DATE: Buffer.from([0x80, 0xB0, 0x01, 0x67, 0x02, 0x00, 0x08]),     // Issue Date: 8 bytes at 0x0167
  READ_EXPIRE_DATE: Buffer.from([0x80, 0xB0, 0x01, 0x6F, 0x02, 0x00, 0x08]),    // Expire Date: 8 bytes at 0x016F
  READ_ADDRESS: Buffer.from([0x80, 0xB0, 0x01, 0x5A, 0x02, 0x00, 0x64]),        // Address: 100 bytes at 0x015A (working address)
};

// Type definitions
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

class ThaiIdCardReaderReal {
  private pcscContext: any = null;
  private cardReader: any = null;
  private cardProtocol: number = 0;
  private isConnected: boolean = false;
  private cardData: CardReadResponse | null = null;
  private hardwareDetected: boolean = false;
  private readerInfo: ReaderInfo | null = null;
  private readonly pcscAvailable: boolean;

  constructor() {
    this.pcscAvailable = !!pcsclite;
    void this.initializeReader();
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

  private extractReaderInfo(usbInfo: string): Partial<ReaderInfo> {
    const lines: string[] = usbInfo.split('\n');
    let readerSection: boolean = false;
    const readerData: Partial<ReaderInfo> = {};
    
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

  private async initializePCSC(): Promise<boolean> {
    if (!this.pcscAvailable) {
      console.log('❌ PC/SC library not available');
      return false;
    }

    try {
      this.pcscContext = pcsclite();
      
      this.pcscContext.on('reader', (reader: any) => {
        console.log('📱 PC/SC Reader detected:', reader.name);
        this.cardReader = reader;
        
        reader.on('status', (status: any) => {
          console.log('📊 Card status:', status);
          this.isConnected = !!(status.state & this.pcscContext.SCARD_STATE_PRESENT);
        });

        reader.on('error', (err: any) => {
          console.log('❌ PC/SC Reader error:', err.message);
        });
      });

      this.pcscContext.on('error', (err: any) => {
        console.log('❌ PC/SC Context error:', err.message);
      });

      return true;
    } catch (error) {
      console.log('❌ Failed to initialize PC/SC:', error);
      return false;
    }
  }


  private async sendAPDU(command: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      if (!this.cardReader) {
        reject(new Error('No card reader available'));
        return;
      }

      // If already connected, just transmit
      if (this.cardReader.connected) {
        console.log('📡 Using existing connection for APDU transmission');
        console.log('🔧 Using protocol:', this.cardProtocol);
        
        this.cardReader.transmit(command, 256, this.cardProtocol, async (err: any, data: Buffer) => {
          if (err) {
            console.log(`❌ APDU transmission failed:`, err.message);
            reject(err);
          } else {
            console.log(`✅ APDU response received with protocol ${this.cardProtocol}:`, data.toString('hex'));
            
            // Check if response indicates more data available (61XX status codes)
            if (data.length >= 2) {
              const sw1 = data[data.length - 2];
              const sw2 = data[data.length - 1];
              
              if (sw1 === 0x61) {
                // More data available - send GET_RESPONSE command
                console.log(`📥 More data available (${sw2} bytes), sending GET_RESPONSE...`);
                const getResponseCmd = Buffer.from([0x00, 0xC0, 0x00, 0x00, sw2]);
                
                this.cardReader.transmit(getResponseCmd, 256, this.cardProtocol, (err2: any, responseData: Buffer) => {
                  if (err2) {
                    console.log(`❌ GET_RESPONSE failed:`, err2.message);
                    reject(err2);
                  } else {
                    console.log(`✅ GET_RESPONSE data received:`, responseData.toString('hex'));
                    resolve(responseData);
                  }
                });
              } else if (sw1 === 0x90 && sw2 === 0x00) {
                // Success with data
                resolve(data);
              } else {
                console.log(`⚠️ Unexpected status code: ${sw1.toString(16).padStart(2, '0')}${sw2.toString(16).padStart(2, '0')}`);
                resolve(data);
              }
            } else {
              resolve(data);
            }
          }
        });
      } else {
        reject(new Error('Card not connected - cannot send APDU'));
      }
    });
  }

  private parseThaiText(buffer: Buffer): string {
    // Remove null bytes and padding (0x20 = space)
    const cleaned = buffer.filter(byte => byte !== 0x00 && byte !== 0xFF);
    
    try {
      // Convert buffer to string and clean up
      let text = Buffer.from(cleaned).toString('ascii').trim();
      // Replace hash symbols with spaces and clean up
      text = text.replace(/#/g, ' ').replace(/\s+/g, ' ').trim();
      return text;
    } catch (error) {
      // Fallback to UTF-8 interpretation
      return Buffer.from(cleaned).toString('utf8').trim();
    }
  }

  private parseDateField(buffer: Buffer): string {
    // Thai ID card dates are typically in DDMMYYYY or YYYYMMDD format
    const cleaned = buffer.filter(byte => byte !== 0x00 && byte !== 0xFF);
    const dateStr = Buffer.from(cleaned).toString('ascii').trim();
    
    // Convert Buddhist Era to Christian Era if needed
    if (dateStr.length === 8) {
      const year = parseInt(dateStr.substring(0, 4));
      const month = dateStr.substring(4, 6);
      const day = dateStr.substring(6, 8);
      
      // Convert Buddhist Era (BE) to Christian Era (CE) if year > 2000
      const ceYear = year > 2400 ? year - 543 : year;
      return `${day}/${month}/${ceYear}`;
    }
    
    return dateStr;
  }

  private async readRealCardData(): Promise<ThaiIdCardData> {
    try {
      console.log('🔧 Starting real card data reading...');
      
      // Wait a bit for auto-connection to stabilize
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Force connection attempt if not connected
      if (!this.cardReader) {
        throw new Error('No card reader available');
      }
      
      if (!this.cardReader.connected) {
        console.log('🔄 Card not connected, attempting connection...');
        
        // Use simple connection approach that was working
        console.log('🔄 Trying SHARED mode...');
        await new Promise<void>((resolve, reject) => {
          this.cardReader.connect({ share_mode: this.cardReader.SCARD_SHARE_SHARED }, (err: any, protocol: any) => {
            if (err) {
              console.log('❌ SHARED mode failed:', err.message);
              reject(err);
            } else {
              this.cardProtocol = protocol;
              console.log('✅ Connected with SHARED mode, established protocol:', protocol);
              resolve();
            }
          });
        });
      }
      
      // Select Thai ID Card applet
      console.log('📱 Selecting Thai ID Card applet...');
      const selectResponse = await this.sendAPDU(THAI_ID_COMMANDS.SELECT_APPLET);
      console.log('📋 Select applet response:', selectResponse.toString('hex'));
      
      // Read all card fields - restore parallel reading that was working
      const [cidData, nameThData, nameEnData, birthData, genderData, 
             issuerData, issueDateData, expireDateData, addressData] = await Promise.all([
        this.sendAPDU(THAI_ID_COMMANDS.READ_CID),
        this.sendAPDU(THAI_ID_COMMANDS.READ_NAME_TH),
        this.sendAPDU(THAI_ID_COMMANDS.READ_NAME_EN),
        this.sendAPDU(THAI_ID_COMMANDS.READ_BIRTH),
        this.sendAPDU(THAI_ID_COMMANDS.READ_GENDER),
        this.sendAPDU(THAI_ID_COMMANDS.READ_ISSUER),
        this.sendAPDU(THAI_ID_COMMANDS.READ_ISSUE_DATE),
        this.sendAPDU(THAI_ID_COMMANDS.READ_EXPIRE_DATE),
        this.sendAPDU(THAI_ID_COMMANDS.READ_ADDRESS)
      ]);

      // Remove status codes (SW1 SW2) from response data
      const cleanCidData = cidData.slice(0, cidData.length >= 2 ? -2 : cidData.length);
      const cleanNameEnData = nameEnData.slice(0, nameEnData.length >= 2 ? -2 : nameEnData.length);
      const cleanNameThData = nameThData.slice(0, nameThData.length >= 2 ? -2 : nameThData.length);
      const cleanBirthData = birthData.slice(0, birthData.length >= 2 ? -2 : birthData.length);
      const cleanGenderData = genderData.slice(0, genderData.length >= 2 ? -2 : genderData.length);
      const cleanAddressData = addressData.slice(0, addressData.length >= 2 ? -2 : addressData.length);
      const cleanIssueDateData = issueDateData.slice(0, issueDateData.length >= 2 ? -2 : issueDateData.length);
      const cleanExpireDateData = expireDateData.slice(0, expireDateData.length >= 2 ? -2 : expireDateData.length);
      const cleanIssuerData = issuerData.slice(0, issuerData.length >= 2 ? -2 : issuerData.length);

      console.log('🔍 Raw data received:');
      console.log('  CID:', cleanCidData.toString('hex'), '→', this.parseThaiText(cleanCidData));
      console.log('  Name EN:', cleanNameEnData.toString('hex'), '→', this.parseThaiText(cleanNameEnData));
      console.log('  Name TH:', cleanNameThData.toString('hex'), '→', this.parseThaiText(cleanNameThData));
      console.log('  Birth:', cleanBirthData.toString('hex'), '→', this.parseDateField(cleanBirthData));
      console.log('  Gender:', cleanGenderData.toString('hex'), '→', this.parseThaiText(cleanGenderData));
      console.log('  Address:', cleanAddressData.toString('hex'), '→', this.parseThaiText(cleanAddressData));

      const genderValue = this.parseThaiText(cleanGenderData);
      const gender = genderValue === '1' || genderValue.toLowerCase().includes('m') ? 'ชาย' : 'หญิง';

      return {
        citizenId: this.parseThaiText(cleanCidData),
        nameEn: this.parseThaiText(cleanNameEnData),
        nameTh: this.parseThaiText(cleanNameThData),
        dateOfBirth: this.parseDateField(cleanBirthData),
        gender: gender,
        address: this.parseThaiText(cleanAddressData),
        issueDate: this.parseDateField(cleanIssueDateData),
        expireDate: this.parseDateField(cleanExpireDateData),
        issuer: this.parseThaiText(cleanIssuerData),
        readerType: 'Zoweetek ZW-12026-3 (Real PC/SC Communication)',
        note: 'Real Thai ID card data read via PC/SC protocol'
      };
    } catch (error) {
      throw new Error(`Failed to read card data: ${error}`);
    }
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
            detected: 'USB System Profiler',
            ...readerData
          };
          
          console.log('📋 Reader info:', this.readerInfo);
          
          // Try to initialize PC/SC
          const pcscInitialized = await this.initializePCSC();
          if (pcscInitialized) {
            console.log('✅ PC/SC initialized - ready for real card reading');
          } else {
            console.log('🎭 Using enhanced simulation mode with real hardware detected');
          }
        } catch (error) {
          console.log('⚠️ Error setting up PC/SC:', error);
          console.log('🎭 Falling back to enhanced simulation mode');
        }
      } else {
        console.log('⚠️  No smart card reader detected via USB');
      }
      
      // Simulate card presence
      setTimeout(() => {
        this.isConnected = true;
        if (this.hardwareDetected && this.pcscAvailable) {
          console.log('📱 Real hardware ready: Thai ID card can be read via PC/SC');
        } else if (this.hardwareDetected) {
          console.log('📱 Enhanced simulation: Thai ID card detected (Real Zoweetek reader connected)');
        } else {
          console.log('📱 Pure simulation: Thai ID card detected (No hardware detected)');
        }
      }, 1000);
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.log('⚠️  Reader initialization error:', errorMessage);
      this.isConnected = true; // Fallback to simulation
    }
  }

  public async readCard(): Promise<CardReadResponse> {
    return new Promise<CardReadResponse>((resolve) => {
      setTimeout(async () => {
        try {
          let cardData: ThaiIdCardData;
          let status: string;

          // Debug the conditions for real card reading
          console.log('🔍 Card read conditions:');
          console.log('  hardwareDetected:', this.hardwareDetected);
          console.log('  pcscAvailable:', this.pcscAvailable);
          console.log('  isConnected:', this.isConnected);
          console.log('  cardReader:', !!this.cardReader);
          
          // Try real card reading if PC/SC is available and hardware detected
          // Remove isConnected check since it becomes unreliable after failed attempts
          if (this.hardwareDetected && this.pcscAvailable && this.cardReader) {
            console.log('📱 Attempting real card read via PC/SC...');
            cardData = await this.readRealCardData();
            status = 'success_real_card_data';
            console.log('✅ Real card data read successfully!');
          } else {
            throw new Error(`Card reading not possible: hardwareDetected=${this.hardwareDetected}, pcscAvailable=${this.pcscAvailable}, cardReader=${!!this.cardReader}`);
          }

          const response: CardReadResponse = {
            status,
            cardPresent: true,
            timestamp: new Date().toISOString(),
            readerInfo: this.readerInfo,
            data: cardData
          };
          
          this.cardData = response;
          resolve(response);
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          console.log('❌ Error reading card:', errorMessage);
          
          // No fallback - throw error instead of using simulation
          const errorResponse: CardReadResponse = {
            status: 'error',
            cardPresent: false,
            timestamp: new Date().toISOString(),
            readerInfo: this.readerInfo,
            data: {
              citizenId: '',
              nameEn: '',
              nameTh: '',
              dateOfBirth: '',
              gender: '',
              address: '',
              issueDate: '',
              expireDate: '',
              issuer: '',
              readerType: 'Error - Real card reading failed',
              note: `Error fetching card data: ${errorMessage}`
            }
          };
          
          resolve(errorResponse);
        }
      }, 500);
    });
  }

  public getReaderStatus(): ReaderStatus {
    let mode: string;
    let message: string;

    if (this.hardwareDetected && this.pcscAvailable) {
      mode = 'real_hardware_pcsc_ready';
      message = '✅ Real Zoweetek reader with PC/SC - ready for actual Thai ID card reading';
    } else if (this.hardwareDetected) {
      mode = 'enhanced_simulation_with_real_hardware';
      message = '✅ Real Zoweetek smart card reader detected via USB (using enhanced simulation for protocol)';
    } else {
      mode = 'pure_simulation';
      message = '❌ No smart card reader hardware detected (using pure simulation)';
    }

    return {
      mode,
      readerConnected: this.hardwareDetected,
      cardPresent: this.isConnected,
      readerName: this.hardwareDetected ? 'Zoweetek ZW-12026-3' : 'No hardware detected',
      message,
      hardwareInfo: this.readerInfo,
      lastCardData: this.cardData,
      capabilities: {
        realHardware: this.hardwareDetected,
        simulatedProtocol: !this.pcscAvailable,
        thaiIdCards: true,
        photoReading: false
      }
    };
  }

  public close(): void {
    if (this.pcscContext) {
      try {
        this.pcscContext.close();
        console.log('🔌 Closed PC/SC context');
      } catch (error) {
        console.log('⚠️ Error closing PC/SC context:', error);
      }
    }
    console.log('🔌 Card reader closed');
  }
}

export default ThaiIdCardReaderReal;
export { ThaiIdCardReaderReal, ReaderStatus, CardReadResponse, ThaiIdCardData, ReaderInfo };
