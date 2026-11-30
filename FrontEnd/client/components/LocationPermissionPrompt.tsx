import React, { useState } from "react";
import {
  MapPin,
  ShieldCheck,
  FlaskConical,
  Clock,
  X,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Navigation,
} from "lucide-react";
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
  title = "Izinkan Akses Lokasi",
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
        // Tandai di sessionStorage bahwa izin sudah diizinkan untuk sesi ini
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
            "Akses lokasi ditolak di browser. Anda dapat mengizinkannya secara manual melalui ikon setelan/gembok di bilah alamat browser."
          );
        } else {
          setErrorMessage("Gagal mendeteksi koordinat lokasi saat ini: " + error.message);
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
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 select-none">
      {/* Backdrop */}
      <div
        className={`fixed inset-0 transition-opacity ${
          isHC ? "bg-black/95" : "bg-slate-950/75 backdrop-blur-sm"
        }`}
        onClick={handleDenyClick}
      />

      {/* Modal Dialog Card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-prompt-title"
        className={`relative z-10 w-full max-w-lg rounded-2xl p-6 sm:p-7 shadow-2xl transition-all animate-in fade-in zoom-in-95 duration-200 ${
          isHC
            ? "bg-black text-[#ffff00] border-4 border-[#ffff00]"
            : "bg-card text-card-foreground border border-border"
        }`}
      >
        {/* Tombol Tutup */}
        <button
          onClick={handleDenyClick}
          aria-label="Tutup dialog"
          className={`absolute top-4 right-4 rounded-full p-1.5 transition-colors ${
            isHC
              ? "text-[#ffff00] hover:bg-[#ffff00] hover:text-black border border-[#ffff00]"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header Icon & Badges */}
        <div className="flex flex-col items-center text-center mb-5">
          <div className="relative mb-3.5">
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center shadow-md ${
                isHC
                  ? "bg-black border-2 border-[#ffff00] text-[#ffff00]"
                  : "bg-primary/10 text-primary border border-primary/20"
              }`}
            >
              <MapPin className="h-8 w-8 animate-bounce" />
            </div>
            <div
              className={`absolute -bottom-1 -right-1 rounded-full p-1 shadow-sm ${
                isHC
                  ? "bg-black border border-[#ffff00] text-[#ffff00]"
                  : "bg-background border border-border text-emerald-600"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>

          <h2
            id="location-prompt-title"
            className={`text-xl sm:text-2xl font-bold tracking-tight mb-2 ${
              isHC ? "text-[#ffff00]" : "text-foreground"
            }`}
          >
            {title}
          </h2>

          <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                isHC
                  ? "bg-black border border-[#ffff00] text-[#ffff00]"
                  : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
              }`}
            >
              <ShieldCheck className="h-3 w-3" /> Aman & Terjaga
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                isHC
                  ? "bg-black border border-[#ffff00] text-[#ffff00]"
                  : "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
              }`}
            >
              <FlaskConical className="h-3 w-3" /> Mode Testing
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                isHC
                  ? "bg-black border border-[#ffff00] text-[#ffff00]"
                  : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
              }`}
            >
              <Clock className="h-3 w-3" /> Akses Sementara
            </span>
          </div>
        </div>

        {/* Deskripsi & Poin Keamanan */}
        <div className="space-y-3 mb-6">
          <p
            className={`text-sm leading-relaxed text-center ${
              isHC ? "text-white" : "text-muted-foreground"
            }`}
          >
            ARAHIN memerlukan izin akses lokasi perangkat untuk memberikan rekomendasi rute
            transportasi umum ramah disabilitas dan menampilkan halte terdekat dari posisi Anda.
          </p>

          <div
            className={`rounded-xl p-4 space-y-3 ${
              isHC
                ? "bg-black border-2 border-[#ffff00]"
                : "bg-muted/40 border border-border"
            }`}
          >
            {/* Poin 1: Aman */}
            <div className="flex items-start gap-3">
              <div
                className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                  isHC
                    ? "bg-black border border-[#ffff00] text-[#ffff00]"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div className="text-xs sm:text-sm">
                <span className="font-bold">Aman Digunakan: </span>
                <span className={isHC ? "text-white" : "text-muted-foreground"}>
                  Koordinat GPS Anda hanya diolah langsung pada peramban (browser) untuk kalkulasi jarak dan rute, serta tidak pernah disimpan permanen atau dibagikan ke pihak ketiga.
                </span>
              </div>
            </div>

            {/* Poin 2: Testing Only */}
            <div className="flex items-start gap-3">
              <div
                className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                  isHC
                    ? "bg-black border border-[#ffff00] text-[#ffff00]"
                    : "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
                }`}
              >
                <FlaskConical className="h-4 w-4" />
              </div>
              <div className="text-xs sm:text-sm">
                <span className="font-bold">Hanya untuk Pengujian (Testing): </span>
                <span className={isHC ? "text-white" : "text-muted-foreground"}>
                  Fitur ini digunakan secara terbatas untuk pengujian akurasi navigasi peta, rekomendasi halte transit, dan pelaporan fasilitas umum ARAHIN.
                </span>
              </div>
            </div>

            {/* Poin 3: Hanya aktif saat akses & berhenti setelah keluar */}
            <div className="flex items-start gap-3">
              <div
                className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                  isHC
                    ? "bg-black border border-[#ffff00] text-[#ffff00]"
                    : "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300"
                }`}
              >
                <Clock className="h-4 w-4" />
              </div>
              <div className="text-xs sm:text-sm">
                <span className="font-bold">Hanya Aktif Saat Akses Web: </span>
                <span className={isHC ? "text-white" : "text-muted-foreground"}>
                  Pelacakan GPS hanya aktif selama Anda membuka web ini dan akan <strong>langsung berhenti sepenuhnya</strong> begitu Anda menutup tab atau keluar dari web ARAHIN.
                </span>
              </div>
            </div>
          </div>

          {/* Pesan Error Jika Ditolak Browser */}
          {errorMessage && (
            <div
              className={`p-3 rounded-xl flex items-start gap-2.5 text-xs ${
                isHC
                  ? "bg-black border-2 border-red-500 text-red-400"
                  : "bg-destructive/10 border border-destructive/20 text-destructive"
              }`}
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="leading-relaxed">{errorMessage}</div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col-reverse sm:flex-row items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleDenyClick}
            disabled={isRequesting}
            className={`w-full sm:w-1/2 h-11 rounded-xl font-bold text-sm ${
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
            className={`w-full sm:w-1/2 h-11 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-md ${
              isHC
                ? "bg-[#ffff00] text-black border-2 border-[#ffff00] hover:bg-[#ffff00]/90"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            }`}
          >
            {isRequesting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Meminta Izin...</span>
              </>
            ) : (
              <>
                <Navigation className="h-4 w-4" />
                <span>Izinkan Akses Lokasi</span>
              </>
            )}
          </Button>
        </div>

        {/* Footer Hint */}
        <p
          className={`text-[11px] text-center mt-3.5 ${
            isHC ? "text-white/70" : "text-muted-foreground/80"
          }`}
        >
          Anda selalu dapat mencabut izin ini kapan saja melalui pengaturan privasi browser Anda.
        </p>
      </div>
    </div>
  );
}
