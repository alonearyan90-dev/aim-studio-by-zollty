# Aim STudio by zollty 🎯

A pure **BGMI FPP Aim Trainer** built for both **Mobile (Android APK / Touch + Real Hardware Gyroscope)** and **PC Mouse** — zero external libraries, zero ads, 100% offline-ready.

> Made with ❤️ · Please support on YouTube — **Zollty Playz**

## 🌐 Live Play & APK Download
- **Play in Browser (HTTPS · Real Mobile Gyro Ready):** https://alonearyan90-dev.github.io/aim-studio-by-zollty/
- **Download Android APK (`v1.2.0`):** See the [Releases](https://github.com/alonearyan90-dev/aim-studio-by-zollty/releases/latest) page (`Aim-STudio-by-zollty.apk`)

## ✨ Features
- **3 Rounds × 2 Minutes** session format with a complete **Final Performance Report**:
  - Total **Headshots**, **Body Shots**, **Missed Shots**, **Accuracy %**, **Headshot Rate %**
  - Shot Breakdown Donut Chart + **Hit Silhouette Heatmap**
  - Round-by-Round Table, Tracking Uptime %, Avg TTK, Best Streak & BGMI Rank (`SILVER` → `CONQUEROR`)
  - Personalized coach tips + **Save Report PNG** (native Android Gallery save!) & **Share Report**
  - Persistent **Match History** (`localStorage`) + editable **Player Profile & Rank**
- **8 BGMI Weapons with True 3D FPP Viewmodels:** `M416`, `AKM`, `Beryl M762`, `SCAR-L`, `UMP45`, `DP-28` (top pan mag!), `Groza`, `AWM`
- **4 BGMI Maps:** `Erangel Range`, `Miramar Highway`, `Livik Arena`, `Sanhok Bootcamp`
- **4 Scopes:** `Hip Fire (1)`, `Red Dot (2)`, `3x Scope (3)`, `4x Scope (4)`
- **5 Training Modes:** `Jiggle Tracing`, `Car Tracing` (UAZ/Dacia/Buggy), `Headshot Flick`, `Spray Transfer`, `Mixed Pro Drill`
- **Gyroscope + Non-Gyroscope:**
  - `OFF`, `ADS Gyro`, `Full Gyro`
  - **Reverse Gyro** (invert gyroscope toggle)
  - Real hardware `DeviceOrientationEvent` on mobile + smooth mouse gyro simulation on PC
- **Mobile 4-Finger Claw + Custom Controls Editor:**
  - Drag & drop any button (`JIGGLE`, `FIRE L`, `FIRE R`, `SCOPE`, `CROUCH`, `R`, `⌖`)
  - Adjust **Size** & **Opacity**, Save/Reset layout anytime
- **Settings Panel:** Gyro sensitivity, Lens/ADS sensitivity, Reverse Gyro, Graphics (`Low / Medium / High`), Volume, Brightness, Crosshair color, Hold RMB to Scope

## 📁 Project Structure
- `index.html`, `style.css`, `manifest.json`, `js/` — Complete standalone web game
- `android/` — Lightweight native Android WebView wrapper (`MainActivity.java`, `AndroidManifest.xml`, `build_apk.ps1`, launcher icon) using a virtual offline `https://aimstudio.zollty/` origin + native `AndroidBridge` for saving/sharing PNG reports directly to the phone's Gallery

## 🔨 Build Android APK Locally
Requires Android SDK (`build-tools 36.0.0`, `platforms/android-37.0`) and Android Studio JBR:
```powershell
powershell -ExecutionPolicy Bypass -File android\build_apk.ps1
```
*(Signing keystore `*.jks` is excluded via `.gitignore`.)*
