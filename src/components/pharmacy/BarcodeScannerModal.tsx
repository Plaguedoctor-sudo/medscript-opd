'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Camera, ScanLine, Volume2, VolumeX, Keyboard }  from 'lucide-react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (scannedCode: string) => void;
  title?: string;
  description?: string;
}

export function BarcodeScannerModal({
  isOpen,
  onClose,
  onScan,
  title = 'Barcode & QR Scanner',
  description = 'Point your camera at a medicine box, strip barcode, or prescription QR code.',
}: BarcodeScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const [hasCamera, setHasCamera] = useState<boolean>(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [detectedFormat, setDetectedFormat] = useState<string | null>(null);

  // Audio beep generator using Web Audio API
  const playBeep = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const audioCtx = new AudioCtx();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(1400, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.12);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start();
      osc.stop(audioCtx.currentTime + 0.12);
    } catch {
      // AudioContext not allowed or muted
    }
  }, [soundEnabled]);

  const handleSuccessfulScan = useCallback(
    (code: string, format?: string) => {
      const clean = code.trim();
      if (!clean) return;
      playBeep();
      setDetectedFormat(format || 'Barcode');
      setTimeout(() => {
        onScan(clean);
        onClose();
      }, 200);
    },
    [onScan, onClose, playBeep]
  );

  // Initialize Camera & BarcodeDetector loop
  useEffect(() => {
    if (!isOpen) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      setIsScanning(false);
      return;
    }

    let isMounted = true;
    setCameraError(null);
    setIsScanning(true);

    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setHasCamera(false);
          setCameraError('Camera access is not supported by your browser.');
          return;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });

        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        // Initialize Native BarcodeDetector API if available
        if ('BarcodeDetector' in window) {
          const BarcodeDetectorCtor = (window as Window & { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string; format?: string }>> } }).BarcodeDetector;
          if (!BarcodeDetectorCtor) return;
          const barcodeDetector = new BarcodeDetectorCtor({
            formats: ['code_128', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code', 'data_matrix'],
          });

          const detectFrame = async () => {
            if (!isMounted || !videoRef.current || videoRef.current.readyState < 2) {
              animFrameRef.current = requestAnimationFrame(detectFrame);
              return;
            }

            try {
              const barcodes = await barcodeDetector.detect(videoRef.current);
              if (barcodes && barcodes.length > 0) {
                const detected = barcodes[0];
                if (detected.rawValue) {
                  handleSuccessfulScan(detected.rawValue, detected.format);
                  return; // scan complete
                }
              }
            } catch {
              // Frame dropped or detection error
            }

            animFrameRef.current = requestAnimationFrame(detectFrame);
          };

          animFrameRef.current = requestAnimationFrame(detectFrame);
        }
      } catch (err) {
        console.warn('Camera initialization warning:', err);
        setHasCamera(false);
        setCameraError('Could not start camera. You can scan with a USB barcode reader or type manually below.');
      }
    }

    startCamera();

    return () => {
      isMounted = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [isOpen, handleSuccessfulScan]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleSuccessfulScan(manualCode);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-slate-950 text-white border-slate-800">
        <DialogHeader className="p-4 bg-slate-900 border-b border-slate-800 flex flex-row items-center justify-between">
          <div>
            <DialogTitle className="text-base font-bold flex items-center gap-2 text-white">
              <ScanLine className="w-5 h-5 text-emerald-400 animate-pulse" />
              {title}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400 mt-0.5">
              {description}
            </DialogDescription>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              title={soundEnabled ? 'Mute Beep' : 'Enable Beep'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>
          </div>
        </DialogHeader>

        {/* Camera Viewport */}
        <div className="relative w-full aspect-4/3 bg-black flex items-center justify-center overflow-hidden">
          {hasCamera && !cameraError ? (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {/* Target Scan Reticle Overlay */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-64 h-44 border-2 border-emerald-400/80 rounded-xl relative shadow-[0_0_20px_rgba(52,211,153,0.3)]">
                  <div className="absolute top-0 left-0 w-4 h-4 border-t-4 border-l-4 border-emerald-400 -mt-1 -ml-1 rounded-tl" />
                  <div className="absolute top-0 right-0 w-4 h-4 border-t-4 border-r-4 border-emerald-400 -mt-1 -mr-1 rounded-tr" />
                  <div className="absolute bottom-0 left-0 w-4 h-4 border-b-4 border-l-4 border-emerald-400 -mb-1 -ml-1 rounded-bl" />
                  <div className="absolute bottom-0 right-0 w-4 h-4 border-b-4 border-r-4 border-emerald-400 -mb-1 -mr-1 rounded-br" />
                  <div className="w-full h-0.5 bg-red-500/80 absolute top-1/2 -translate-y-1/2 animate-pulse shadow-sm" />
                </div>
              </div>
              <div className="absolute bottom-2 left-0 right-0 text-center pointer-events-none">
                <span className="text-[11px] bg-black/75 px-3 py-1 rounded-full text-slate-300 font-mono">
                  Align barcode or QR within frame
                </span>
              </div>
            </>
          ) : (
            <div className="p-6 text-center text-slate-400 space-y-3">
              <Camera className="w-12 h-12 mx-auto text-slate-600" />
              <p className="text-xs text-amber-300 font-medium">{cameraError || 'Camera unavailable.'}</p>
              <p className="text-[11px] text-slate-400">
                You can use a physical USB barcode scanner, or type the code manually below.
              </p>
            </div>
          )}

          {detectedFormat && (
            <div className="absolute inset-0 bg-emerald-950/80 backdrop-blur-xs flex items-center justify-center">
              <div className="text-center">
                <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto mb-2">
                  ✓
                </div>
                <div className="text-sm font-bold text-white">Scanned!</div>
                <div className="text-xs text-emerald-300 font-mono mt-0.5">{detectedFormat}</div>
              </div>
            </div>
          )}
        </div>

        {/* Manual Barcode Input & USB Scanner Buffer */}
        <div className="p-4 bg-slate-900 border-t border-slate-800 space-y-3">
          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Keyboard className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Scan with USB reader or enter code..."
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                autoFocus
                className="pl-9 bg-slate-950 border-slate-700 text-white placeholder:text-slate-500 text-xs font-mono h-9"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              disabled={!manualCode.trim()}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-9 font-semibold px-4"
            >
              Lookup
            </Button>
          </form>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>USB Barcode Hand-Scanners work automatically</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-xs text-slate-400 hover:text-white h-7 px-2"
            >
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
