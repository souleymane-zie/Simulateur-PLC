"use client";

import * as THREE from "three";

/** Génère une texture de façade type SIMATIC S7-1200 pour un CPU ou un module SM. */
export function createModuleFaceTexture(opts: {
  name: string;
  orderNumber: string;
  isCpu: boolean;
  slot: number;
}): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Fond anthracite façade
    ctx.fillStyle = "#334155";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Bandeau supérieur bleu-pétrole Siemens
    ctx.fillStyle = "#0f766e";
    ctx.fillRect(0, 0, canvas.width, 76);

    // Marque & gamme
    ctx.fillStyle = "#ccfbf1";
    ctx.font = "bold 22px monospace";
    ctx.fillText("SIMATIC S7-1200", 20, 34);

    ctx.fillStyle = "#99f6e4";
    ctx.font = "18px monospace";
    ctx.fillText(`SLOT ${opts.slot}`, canvas.width - 96, 34);

    // Nom court du module
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(opts.name, 20, 64);

    // Zone centrale : référence MLFB
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "bold 21px monospace";
    ctx.fillText(opts.orderNumber, 20, 118);

    // Légendes LED / bornes
    ctx.fillStyle = "#94a3b8";
    ctx.font = "18px monospace";
    if (opts.isCpu) {
      ctx.fillText("RUN/STOP   ERROR   MAINT", 20, 165);
      ctx.fillText("PROFINET / LAN", 20, 224);
    } else {
      ctx.fillText("DIAG   MODULE EXTENSION", 20, 165);
      ctx.fillText("24 V DC / ANALOG", 20, 224);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Texture chevron répétitive pour la bande transporteuse du convoyeur. */
export function createConveyorBeltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, 256, 256);

    // Grain subtil
    ctx.fillStyle = "#0f172a";
    for (let x = 0; x < 256; x += 32) {
      ctx.fillRect(x, 0, 4, 256);
    }

    // Chevrons directionnels vers +X
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 6;
    for (let x = -64; x < 320; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.lineTo(x + 36, 128);
      ctx.lineTo(x, 238);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
