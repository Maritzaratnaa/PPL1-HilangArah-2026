import React, { useState } from "react";
import { MapPin, X, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIsHighContrast } from "@/hooks/useTheme";

export interface LocationPermissionPromptProps {
  isOpen: boolean;
  onClose: () => void;
  onAllow?: (position: GeolocationPosition) => void;
  onDeny?: (error?: GeolocationPositionError | Error) => void;
  title?: string;
}

export function LocationPermissionPrompt({
  isOpen,
  onClose,
  onAllow,
  onDeny,
  title = "Izin Akses Lokasi",
}: LocationPermissionPromptProps) {
  const isHC = useIsHighContrast();
  const [isRequesting, setIsRequesting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAllowClick = () => {
    setErrorMessage(null);

    if (!navigator.geolocation) {
      setErrorMessage("Perangkat Anda tidak mendukung fitur lokasi (Geolocation).");
      if (onDeny) onDeny(new Error("Geolocation unsupported"));
      return;
    }

    setIsRequesting(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsRequesting(false);
        try {
          sessionStorage.setItem("arahin_location_permission", "granted");
          sessionStorage.setItem("arahin_location_prompt_seen", "true");
        } catch (e) {
          console.error("Storage error:", e);
        }

        if (onAllow) {
          onAllow(position);
        }
        onClose();
      },
      (error) => {
        setIsRequesting(false);
        try {
          sessionStorage.setItem("arahin_location_permission", "denied");
          sessionStorage.setItem("arahin_location_prompt_seen", "true");
        } catch (e) {
          console.error("Storage error:", e);
        }

        if (error.code === error.PERMISSION_DENIED) {
          setErrorMessage(
            "Akses lokasi ditolak browser. Anda dapat mengaktifkannya manual via pengaturan perizinan browser."
          );
        } else {
          setErrorMessage("Gagal mendeteksi lokasi saat ini: " + error.message);
        }

        if (onDeny) {
          onDeny(error);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const handleDenyClick = () => {
    try {
      sessionStorage.setItem("arahin_location_permission", "denied");
      sessionStorage.setItem("arahin_location_prompt_seen", "true");
    } catch (e) {
      console.error("Storage error:", e);
    }
    if (onDeny) {
      onDeny(new Error("User dismissed permission prompt"));
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 select-none">
      {/* Backdrop */}
      <div
        className={`fixed inset-0 transition-opacity ${
          isHC ? "bg-black/95" : "bg-slate-950/70 backdrop-blur-sm"
        }`}
        onClick={handleDenyClick}
      />

      {/* Modal Dialog Card (Compact & Fits All Viewports) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-prompt-title"
        className={`relative z-10 w-full max-w-md rounded-2xl p-5 sm:p-6 shadow-2xl transition-all animate-in fade-in zoom-in-95 duration-150 ${
          isHC
            ? "bg-black text-[#ffff00] border-4 border-[#ffff00]"
            : "bg-card text-card-foreground border border-border"
        }`}
      >
        {/* Tombol Tutup */}
        <button
          onClick={handleDenyClick}
          aria-label="Tutup dialog"
          className={`absolute top-4 right-4 rounded-full p-1 transition-colors ${
            isHC
              ? "text-[#ffff00] hover:bg-[#ffff00] hover:text-black border border-[#ffff00]"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header Icon & Title */}
        <div className="flex items-center gap-3 mb-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isHC
                ? "bg-black border-2 border-[#ffff00] text-[#ffff00]"
                : "bg-primary/10 text-primary border border-primary/20"
            }`}
          >
            <MapPin className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="location-prompt-title"
              className={`text-base sm:text-lg font-bold leading-tight ${
                isHC ? "text-[#ffff00]" : "text-foreground"
              }`}
            >
              {title}
            </h2>
            <p className={`text-xs ${isHC ? "text-white/70" : "text-muted-foreground"}`}>
              Izin penggunaan GPS untuk fitur peta dan rute.
            </p>
          </div>
        </div>

        {/* Deskripsi Tepat 3 Baris Kalimat (Tanpa Emoji) */}
        <div
          className={`rounded-xl p-3.5 space-y-2 text-xs sm:text-sm my-3 ${
            isHC
              ? "bg-black border-2 border-[#ffff00] text-white"
              : "bg-muted/40 border border-border text-foreground"
          }`}
        >
          <p className="leading-snug">
            1. Akses lokasi hanya digunakan untuk pengujian fitur rekomendasi rute dan halte terdekat.
          </p>
          <p className="leading-snug">
            2. Data lokasi Anda aman, tidak disimpan permanen, dan tidak dibagikan ke pihak ketiga.
          </p>
          <p className="leading-snug">
            3. Pelacakan hanya aktif selama mengakses web dan otomatis berhenti saat keluar dari web.
          </p>
        </div>

        {/* Pesan Error Jika Ada */}
        {errorMessage && (
          <div
            className={`p-2.5 rounded-lg flex items-start gap-2 text-xs mb-3 ${
              isHC
                ? "bg-black border border-red-500 text-red-400"
                : "bg-destructive/10 border border-destructive/20 text-destructive"
            }`}
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="leading-tight">{errorMessage}</div>
          </div>
        )}

        {/* Tombol Aksi */}
        <div className="flex items-center gap-2.5 pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={handleDenyClick}
            disabled={isRequesting}
            className={`w-1/2 h-9 sm:h-10 rounded-xl font-semibold text-xs sm:text-sm ${
              isHC
                ? "bg-black text-[#ffff00] border-2 border-[#ffff00] hover:bg-[#ffff00] hover:text-black"
                : "border-border hover:bg-muted text-foreground"
            }`}
          >
            Nanti Saja
          </Button>

          <Button
            type="button"
            onClick={handleAllowClick}
            disabled={isRequesting}
            className={`w-1/2 h-9 sm:h-10 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm ${
              isHC
                ? "bg-[#ffff00] text-black border-2 border-[#ffff00] hover:bg-[#ffff00]/90"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            }`}
          >
            {isRequesting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Meminta Izin...</span>
              </>
            ) : (
              <span>Izinkan Lokasi</span>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
