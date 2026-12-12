import { CountryEntry } from '../types/race';

export interface TurfParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export function drawCountryFlag(
  ctx: CanvasRenderingContext2D,
  country: CountryEntry,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 2);
  ctx.clip();

  const colors = country.flagColors;

  switch (country.flagLayout) {
    case 'vertical': {
      const stripeW = w / colors.length;
      colors.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(x + i * stripeW, y, stripeW + 0.5, h);
      });
      break;
    }

    case 'afg': {
      const stripeW = w / 3;
      colors.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(x + i * stripeW, y, stripeW + 0.5, h);
      });
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, h * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'horizontal': {
      const stripeH = h / colors.length;
      colors.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(x, y + i * stripeH, w, stripeH + 0.5);
      });
      if (country.code === 'IND') {
        ctx.strokeStyle = '#000080';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, h * 0.14, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'egy': {
      const stripeH = h / 3;
      colors.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(x, y + i * stripeH, w, stripeH + 0.5);
      });
      ctx.fillStyle = '#C09300';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, h * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'pak': {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y, w * 0.27, h);
      ctx.fillStyle = '#01411C';
      ctx.fillRect(x + w * 0.27, y, w * 0.73, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x + w * 0.62, y + h / 2, h * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#01411C';
      ctx.beginPath();
      ctx.arc(x + w * 0.68, y + h * 0.45, h * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x + w * 0.74, y + h * 0.38, h * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'ksa': {
      ctx.fillStyle = '#006C35';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1, h * 0.1);
      ctx.beginPath();
      ctx.moveTo(x + w * 0.22, y + h * 0.38);
      ctx.lineTo(x + w * 0.78, y + h * 0.38);
      ctx.moveTo(x + w * 0.3, y + h * 0.52);
      ctx.lineTo(x + w * 0.7, y + h * 0.52);
      ctx.moveTo(x + w * 0.24, y + h * 0.72);
      ctx.lineTo(x + w * 0.76, y + h * 0.72);
      ctx.stroke();
      break;
    }

    case 'usa': {
      const stripes = 7;
      const sh = h / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#B22234' : '#FFFFFF';
        ctx.fillRect(x, y + i * sh, w, sh + 0.5);
      }
      ctx.fillStyle = '#3C3B6E';
      ctx.fillRect(x, y, w * 0.45, h * 0.57);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + w * 0.1, y + h * 0.15, 1.5, 1.5);
      ctx.fillRect(x + w * 0.25, y + h * 0.15, 1.5, 1.5);
      ctx.fillRect(x + w * 0.18, y + h * 0.34, 1.5, 1.5);
      break;
    }

    case 'uk': {
      ctx.fillStyle = '#012169';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.8, h * 0.18);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + h);
      ctx.moveTo(x + w, y);
      ctx.lineTo(x, y + h);
      ctx.stroke();
      ctx.strokeStyle = '#C8102E';
      ctx.lineWidth = Math.max(1, h * 0.1);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + w * 0.4, y, w * 0.2, h);
      ctx.fillRect(x, y + h * 0.36, w, h * 0.28);
      ctx.fillStyle = '#C8102E';
      ctx.fillRect(x + w * 0.43, y, w * 0.14, h);
      ctx.fillRect(x, y + h * 0.41, w, h * 0.18);
      break;
    }

    case 'jpn': {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#BC002D';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, h * 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bra': {
      ctx.fillStyle = '#009739';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#FEDD00';
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y + h * 0.15);
      ctx.lineTo(x + w * 0.86, y + h / 2);
      ctx.lineTo(x + w / 2, y + h * 0.85);
      ctx.lineTo(x + w * 0.14, y + h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#012169';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, h * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'uae': {
      ctx.fillStyle = '#00732F';
      ctx.fillRect(x, y, w, h / 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y + h / 3, w, h / 3);
      ctx.fillStyle = '#000000';
      ctx.fillRect(x, y + (2 * h) / 3, w, h / 3);
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(x, y, w * 0.26, h);
      break;
    }
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

export function drawGallopingHorse(
  ctx: CanvasRenderingContext2D,
  country: CountryEntry,
  x: number,
  y: number,
  scale: number,
  stridePhase: number,
  isBoosting: boolean,
  isRacing: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const gallopBob = isRacing ? Math.sin(stridePhase * 2) * 1.15 : 0;
  ctx.translate(0, gallopBob);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 9.5 - gallopBob * 0.6, 13, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boost speed aura
  if (isBoosting) {
    const grad = ctx.createLinearGradient(-28, 0, 8, 0);
    grad.addColorStop(0, 'rgba(251, 191, 36, 0)');
    grad.addColorStop(1, 'rgba(251, 191, 36, 0.55)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-26, -3);
    ctx.lineTo(-4, -3);
    ctx.moveTo(-22, 2);
    ctx.lineTo(-2, 2);
    ctx.stroke();
  }

  // Leg swing angles
  const frontA = isRacing ? Math.sin(stridePhase) * 0.65 : 0.08;
  const frontB = isRacing ? Math.sin(stridePhase + 0.9) * 0.65 : -0.05;
  const backA = isRacing ? Math.sin(stridePhase + Math.PI) * 0.68 : -0.08;
  const backB = isRacing ? Math.sin(stridePhase + Math.PI + 0.85) * 0.68 : 0.06;

  // Helper to draw articulated leg
  const drawLeg = (hipX: number, hipY: number, angle: number, darken: boolean) => {
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(angle);
    ctx.strokeStyle = darken ? country.maneColor : country.coatColor;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 5.2);
    ctx.lineTo(angle > 0 ? 1.5 : -1.2, 8.8);
    ctx.stroke();
    // Hoof
    ctx.fillStyle = '#0f172a';
    ctx.fillRect((angle > 0 ? 0.5 : -2.2), 8.2, 2.2, 1.5);
    ctx.restore();
  };

  // Far legs
  drawLeg(-7.5, 1.5, backB, true);
  drawLeg(6.5, 1.5, frontB, true);

  // Flowing tail
  const tailWave = isRacing ? Math.sin(stridePhase * 1.5) * 2.2 : 0;
  ctx.strokeStyle = country.maneColor;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -2.5);
  ctx.quadraticCurveTo(-16, -2 + tailWave * 0.5, -19.5, 2.2 + tailWave);
  ctx.stroke();

  // Horse torso
  ctx.fillStyle = country.coatColor;
  ctx.beginPath();
  ctx.ellipse(-0.5, -1.5, 10.5, 4.4, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Neck & head
  const headNod = isRacing ? Math.cos(stridePhase * 2) * 0.08 : 0;
  ctx.save();
  ctx.translate(7.2, -3.5);
  ctx.rotate(-0.55 + headNod);
  ctx.fillStyle = country.coatColor;
  ctx.beginPath();
  ctx.moveTo(-2, 2.5);
  ctx.lineTo(0.5, -7.5);
  ctx.lineTo(4.2, -7.2);
  ctx.lineTo(3.5, 2.8);
  ctx.closePath();
  ctx.fill();

  // Mane
  ctx.strokeStyle = country.maneColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-0.8, 1.5);
  ctx.lineTo(0.4, -7.2);
  ctx.stroke();

  // Head / muzzle
  ctx.translate(2.5, -7.2);
  ctx.rotate(0.82);
  ctx.fillStyle = country.coatColor;
  ctx.beginPath();
  ctx.ellipse(2.6, 0, 4.2, 2.1, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  ctx.beginPath();
  ctx.moveTo(-0.5, -1.4);
  ctx.lineTo(-1.2, -4.1);
  ctx.lineTo(1.2, -1.8);
  ctx.fill();

  // Bridle & eye
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(1.5, -0.8, 1, 1);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(4.8, -0.8);
  ctx.lineTo(5.1, 1.4);
  ctx.stroke();
  ctx.restore();

  // Near legs
  drawLeg(-7.2, 1.5, backA, false);
  drawLeg(6.8, 1.5, frontA, false);

  // Saddlecloth with country silk color
  ctx.fillStyle = country.silkPrimary;
  ctx.beginPath();
  ctx.roundRect(-4.8, -5.8, 7.6, 5.2, 1.2);
  ctx.fill();
  ctx.strokeStyle = country.silkSecondary;
  ctx.lineWidth = 0.9;
  ctx.strokeRect(-4.8, -5.8, 7.6, 5.2);

  // Jockey crouching in racing silks
  ctx.save();
  ctx.translate(-1, -6.2);
  // Jockey legs / boots
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-1, 0.5);
  ctx.lineTo(1.5, 2.6);
  ctx.stroke();

  // Jockey torso (leaning forward)
  ctx.fillStyle = country.silkPrimary;
  ctx.beginPath();
  ctx.ellipse(1.6, -2.5, 3.8, 2.1, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Silk stripe
  ctx.strokeStyle = country.silkSecondary;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -2.1);
  ctx.lineTo(3.2, -3.1);
  ctx.stroke();

  // Jockey helmet
  ctx.fillStyle = country.silkSecondary;
  ctx.beginPath();
  ctx.arc(5.1, -4.2, 2.1, 0, Math.PI * 2);
  ctx.fill();
  // Helmet visor
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(5.8, -4.4, 2.1, 0.9);
  ctx.restore();

  ctx.restore();
}
