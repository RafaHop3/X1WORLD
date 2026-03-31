// Flag drawing instructions for Canvas 2D
export interface FlagData {
  name: string;
  code: string;
  continent: string;
  difficulty: 1 | 2 | 3; // 1=easy, 2=medium, 3=hard
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}

const stripe3H = (c1: string, c2: string, c3: string) =>
  (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const s = h / 3;
    ctx.fillStyle = c1; ctx.fillRect(0, 0, w, s);
    ctx.fillStyle = c2; ctx.fillRect(0, s, w, s);
    ctx.fillStyle = c3; ctx.fillRect(0, s * 2, w, s + 1);
  };

const stripe3V = (c1: string, c2: string, c3: string) =>
  (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const s = w / 3;
    ctx.fillStyle = c1; ctx.fillRect(0, 0, s, h);
    ctx.fillStyle = c2; ctx.fillRect(s, 0, s, h);
    ctx.fillStyle = c3; ctx.fillRect(s * 2, 0, s + 1, h);
  };

const drawCircle = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
};

const drawStar = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, points = 5) => {
  ctx.beginPath();
  ctx.fillStyle = color;
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? r : r * 0.4;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
};

const drawCrescent = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, bgColor: string) => {
  drawCircle(ctx, cx, cy, r, color);
  drawCircle(ctx, cx + r * 0.3, cy, r * 0.85, bgColor);
};

export const FLAGS: FlagData[] = [
  // ── EASY (difficulty 1) ──
  { name: 'Brasil', code: 'BR', continent: 'América do Sul', difficulty: 1,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#009c3b'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffdf00';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.07); ctx.lineTo(w * 0.95, h * 0.5);
      ctx.lineTo(w * 0.5, h * 0.93); ctx.lineTo(w * 0.05, h * 0.5);
      ctx.closePath(); ctx.fill();
      drawCircle(ctx, w * 0.5, h * 0.5, h * 0.22, '#002776');
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.28, h * 0.52);
      ctx.quadraticCurveTo(w * 0.5, h * 0.35, w * 0.72, h * 0.52);
      ctx.stroke();
    }},
  { name: 'Japão', code: 'JP', continent: 'Ásia', difficulty: 1,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
      drawCircle(ctx, w * 0.5, h * 0.5, h * 0.25, '#bc002d');
    }},
  { name: 'França', code: 'FR', continent: 'Europa', difficulty: 1,
    draw: stripe3V('#002395', '#fff', '#ed2939') },
  { name: 'Itália', code: 'IT', continent: 'Europa', difficulty: 1,
    draw: stripe3V('#009246', '#fff', '#ce2b37') },
  { name: 'Alemanha', code: 'DE', continent: 'Europa', difficulty: 1,
    draw: stripe3H('#000', '#dd0000', '#ffcc00') },
  { name: 'Argentina', code: 'AR', continent: 'América do Sul', difficulty: 1,
    draw: (ctx, w, h) => {
      stripe3H('#74acdf', '#fff', '#74acdf')(ctx, w, h);
      drawCircle(ctx, w * 0.5, h * 0.5, h * 0.11, '#f6b40e');
      // sun rays simplified
      for (let i = 0; i < 16; i++) {
        const angle = (Math.PI * 2 * i) / 16;
        const r1 = h * 0.12, r2 = h * 0.18;
        ctx.strokeStyle = '#f6b40e'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + Math.cos(angle) * r1, h * 0.5 + Math.sin(angle) * r1);
        ctx.lineTo(w * 0.5 + Math.cos(angle) * r2, h * 0.5 + Math.sin(angle) * r2);
        ctx.stroke();
      }
    }},
  { name: 'Estados Unidos', code: 'US', continent: 'América do Norte', difficulty: 1,
    draw: (ctx, w, h) => {
      const sh = h / 13;
      for (let i = 0; i < 13; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#b22234' : '#fff';
        ctx.fillRect(0, sh * i, w, sh + 1);
      }
      ctx.fillStyle = '#3c3b6e';
      ctx.fillRect(0, 0, w * 0.4, sh * 7);
      for (let r = 0; r < 5; r++)
        for (let c = 0; c < 6; c++)
          drawStar(ctx, w * 0.04 + c * w * 0.06, sh * 0.6 + r * sh * 1.3, 4, '#fff');
    }},
  { name: 'Colômbia', code: 'CO', continent: 'América do Sul', difficulty: 1,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#fcd116'; ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = '#003893'; ctx.fillRect(0, h * 0.5, w, h * 0.25);
      ctx.fillStyle = '#ce1126'; ctx.fillRect(0, h * 0.75, w, h * 0.25 + 1);
    }},
  { name: 'Rússia', code: 'RU', continent: 'Europa', difficulty: 1,
    draw: stripe3H('#fff', '#0039a6', '#d52b1e') },
  { name: 'China', code: 'CN', continent: 'Ásia', difficulty: 1,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#de2910'; ctx.fillRect(0, 0, w, h);
      drawStar(ctx, w * 0.2, h * 0.3, h * 0.18, '#ffde00');
      drawStar(ctx, w * 0.35, h * 0.15, h * 0.06, '#ffde00');
      drawStar(ctx, w * 0.4, h * 0.25, h * 0.06, '#ffde00');
      drawStar(ctx, w * 0.4, h * 0.38, h * 0.06, '#ffde00');
      drawStar(ctx, w * 0.35, h * 0.48, h * 0.06, '#ffde00');
    }},
  { name: 'Canadá', code: 'CA', continent: 'América do Norte', difficulty: 1,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#ff0000'; ctx.fillRect(0, 0, w * 0.25, h);
      ctx.fillStyle = '#fff'; ctx.fillRect(w * 0.25, 0, w * 0.5, h);
      ctx.fillStyle = '#ff0000'; ctx.fillRect(w * 0.75, 0, w * 0.25 + 1, h);
      // maple leaf simplified
      ctx.fillStyle = '#ff0000';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.2);
      ctx.lineTo(w * 0.55, h * 0.4); ctx.lineTo(w * 0.65, h * 0.4);
      ctx.lineTo(w * 0.57, h * 0.5); ctx.lineTo(w * 0.62, h * 0.65);
      ctx.lineTo(w * 0.5, h * 0.55); ctx.lineTo(w * 0.38, h * 0.65);
      ctx.lineTo(w * 0.43, h * 0.5); ctx.lineTo(w * 0.35, h * 0.4);
      ctx.lineTo(w * 0.45, h * 0.4);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(w * 0.48, h * 0.55, w * 0.04, h * 0.2);
    }},
  { name: 'México', code: 'MX', continent: 'América do Norte', difficulty: 1,
    draw: (ctx, w, h) => {
      stripe3V('#006847', '#fff', '#ce1126')(ctx, w, h);
      drawCircle(ctx, w * 0.5, h * 0.5, h * 0.12, '#006847');
    }},
  // ── MEDIUM (difficulty 2) ──
  { name: 'Espanha', code: 'ES', continent: 'Europa', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#aa151b'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f1bf00'; ctx.fillRect(0, h * 0.25, w, h * 0.5);
    }},
  { name: 'Portugal', code: 'PT', continent: 'Europa', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#006600'; ctx.fillRect(0, 0, w * 0.4, h);
      ctx.fillStyle = '#ff0000'; ctx.fillRect(w * 0.4, 0, w * 0.6 + 1, h);
      drawCircle(ctx, w * 0.4, h * 0.5, h * 0.2, '#ffcc00');
      drawCircle(ctx, w * 0.4, h * 0.5, h * 0.15, '#ff0000');
    }},
  { name: 'Turquia', code: 'TR', continent: 'Europa', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#e30a17'; ctx.fillRect(0, 0, w, h);
      drawCrescent(ctx, w * 0.38, h * 0.5, h * 0.25, '#fff', '#e30a17');
      drawStar(ctx, w * 0.53, h * 0.5, h * 0.1, '#fff');
    }},
  { name: 'Suécia', code: 'SE', continent: 'Europa', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#006aa7'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fecc02';
      ctx.fillRect(w * 0.28, 0, w * 0.1, h);
      ctx.fillRect(0, h * 0.4, w, h * 0.2);
    }},
  { name: 'Noruega', code: 'NO', continent: 'Europa', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#ba0c2f'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      ctx.fillRect(w * 0.25, 0, w * 0.14, h);
      ctx.fillRect(0, h * 0.36, w, h * 0.28);
      ctx.fillStyle = '#00205b';
      ctx.fillRect(w * 0.29, 0, w * 0.06, h);
      ctx.fillRect(0, h * 0.42, w, h * 0.16);
    }},
  { name: 'Grécia', code: 'GR', continent: 'Europa', difficulty: 2,
    draw: (ctx, w, h) => {
      const sh = h / 9;
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#0d5eaf' : '#fff';
        ctx.fillRect(0, sh * i, w, sh + 1);
      }
      ctx.fillStyle = '#0d5eaf'; ctx.fillRect(0, 0, w * 0.37, sh * 5);
      ctx.fillStyle = '#fff';
      ctx.fillRect(w * 0.14, 0, w * 0.09, sh * 5);
      ctx.fillRect(0, sh * 1.8, w * 0.37, sh * 1.4);
    }},
  { name: 'Polônia', code: 'PL', continent: 'Europa', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = '#dc143c'; ctx.fillRect(0, h * 0.5, w, h * 0.5 + 1);
    }},
  { name: 'Bélgica', code: 'BE', continent: 'Europa', difficulty: 2,
    draw: stripe3V('#000', '#ffd90c', '#f31830') },
  { name: 'Holanda', code: 'NL', continent: 'Europa', difficulty: 2,
    draw: stripe3H('#ae1c28', '#fff', '#21468b') },
  { name: 'Irlanda', code: 'IE', continent: 'Europa', difficulty: 2,
    draw: stripe3V('#169b62', '#fff', '#ff883e') },
  { name: 'Áustria', code: 'AT', continent: 'Europa', difficulty: 2,
    draw: stripe3H('#ed2939', '#fff', '#ed2939') },
  { name: 'Hungria', code: 'HU', continent: 'Europa', difficulty: 2,
    draw: stripe3H('#ce2939', '#fff', '#477050') },
  { name: 'Peru', code: 'PE', continent: 'América do Sul', difficulty: 2,
    draw: stripe3V('#d91023', '#fff', '#d91023') },
  { name: 'Chile', code: 'CL', continent: 'América do Sul', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = '#d52b1e'; ctx.fillRect(0, h * 0.5, w, h * 0.5 + 1);
      ctx.fillStyle = '#0039a6'; ctx.fillRect(0, 0, w * 0.33, h * 0.5);
      drawStar(ctx, w * 0.165, h * 0.25, h * 0.12, '#fff');
    }},
  { name: 'Uruguai', code: 'UY', continent: 'América do Sul', difficulty: 2,
    draw: (ctx, w, h) => {
      const sh = h / 9;
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#fff' : '#0038a8';
        ctx.fillRect(0, sh * i, w, sh + 1);
      }
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w * 0.35, sh * 5);
      drawCircle(ctx, w * 0.175, sh * 2.5, h * 0.1, '#fcd116');
    }},
  { name: 'Índia', code: 'IN', continent: 'Ásia', difficulty: 2,
    draw: (ctx, w, h) => {
      stripe3H('#ff9933', '#fff', '#138808')(ctx, w, h);
      drawCircle(ctx, w * 0.5, h * 0.5, h * 0.1, '#000080');
      drawCircle(ctx, w * 0.5, h * 0.5, h * 0.07, '#fff');
    }},
  { name: 'Coreia do Sul', code: 'KR', continent: 'Ásia', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
      drawCircle(ctx, w * 0.5, h * 0.5, h * 0.22, '#cd2e3a');
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.22, 0, Math.PI);
      ctx.fillStyle = '#0047a0'; ctx.fill();
    }},
  { name: 'Austrália', code: 'AU', continent: 'Oceania', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#00008b'; ctx.fillRect(0, 0, w, h);
      // Union Jack corner simplified
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(0, 0, w * 0.4, h * 0.5);
      ctx.fillStyle = '#012169';
      ctx.fillRect(w * 0.02, h * 0.02, w * 0.36, h * 0.46);
      // Stars
      drawStar(ctx, w * 0.2, h * 0.3, h * 0.08, '#fff', 7);
      drawStar(ctx, w * 0.75, h * 0.3, h * 0.05, '#fff');
      drawStar(ctx, w * 0.65, h * 0.6, h * 0.05, '#fff');
      drawStar(ctx, w * 0.8, h * 0.7, h * 0.05, '#fff');
      drawStar(ctx, w * 0.85, h * 0.5, h * 0.05, '#fff');
    }},
  { name: 'Egito', code: 'EG', continent: 'África', difficulty: 2,
    draw: (ctx, w, h) => {
      stripe3H('#ce1126', '#fff', '#000')(ctx, w, h);
      // Eagle simplified
      drawCircle(ctx, w * 0.5, h * 0.5, h * 0.1, '#c09300');
    }},
  { name: 'África do Sul', code: 'ZA', continent: 'África', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#e03c31'; ctx.fillRect(0, 0, w, h * 0.33);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, h * 0.3, w, h * 0.06);
      ctx.fillStyle = '#007749'; ctx.fillRect(0, h * 0.36, w, h * 0.28);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, h * 0.64, w, h * 0.06);
      ctx.fillStyle = '#002395'; ctx.fillRect(0, h * 0.67, w, h * 0.33 + 1);
      // Y shape
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w * 0.35, h * 0.5);
      ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffb81c';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.08); ctx.lineTo(w * 0.28, h * 0.5);
      ctx.lineTo(0, h * 0.92); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#007749';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.16); ctx.lineTo(w * 0.22, h * 0.5);
      ctx.lineTo(0, h * 0.84); ctx.closePath(); ctx.fill();
    }},
  { name: 'Nigéria', code: 'NG', continent: 'África', difficulty: 2,
    draw: stripe3V('#008751', '#fff', '#008751') },
  { name: 'Tailândia', code: 'TH', continent: 'Ásia', difficulty: 2,
    draw: (ctx, w, h) => {
      const sh = h / 6;
      ctx.fillStyle = '#ed1c24'; ctx.fillRect(0, 0, w, sh);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, sh, w, sh);
      ctx.fillStyle = '#241d4f'; ctx.fillRect(0, sh * 2, w, sh * 2);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, sh * 4, w, sh);
      ctx.fillStyle = '#ed1c24'; ctx.fillRect(0, sh * 5, w, sh + 1);
    }},
  { name: 'Indonésia', code: 'ID', continent: 'Ásia', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#ce1126'; ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, h * 0.5, w, h * 0.5 + 1);
    }},
  // ── HARD (difficulty 3) ──
  { name: 'Romênia', code: 'RO', continent: 'Europa', difficulty: 3,
    draw: stripe3V('#002b7f', '#fcd116', '#ce1126') },
  { name: 'Chade', code: 'TD', continent: 'África', difficulty: 3,
    draw: stripe3V('#002664', '#fecb00', '#c60c30') },
  { name: 'Costa do Marfim', code: 'CI', continent: 'África', difficulty: 3,
    draw: stripe3V('#f77f00', '#fff', '#009e60') },
  { name: 'Mali', code: 'ML', continent: 'África', difficulty: 3,
    draw: stripe3V('#14b53a', '#fcd116', '#ce1126') },
  { name: 'Senegal', code: 'SN', continent: 'África', difficulty: 3,
    draw: (ctx, w, h) => {
      stripe3V('#00853f', '#fdef42', '#e31b23')(ctx, w, h);
      drawStar(ctx, w * 0.5, h * 0.5, h * 0.12, '#00853f');
    }},
  { name: 'Camarões', code: 'CM', continent: 'África', difficulty: 3,
    draw: (ctx, w, h) => {
      stripe3V('#007a5e', '#ce1126', '#fcd116')(ctx, w, h);
      drawStar(ctx, w * 0.5, h * 0.5, h * 0.12, '#fcd116');
    }},
  { name: 'Paquistão', code: 'PK', continent: 'Ásia', difficulty: 3,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w * 0.25, h);
      ctx.fillStyle = '#01411c'; ctx.fillRect(w * 0.25, 0, w * 0.75 + 1, h);
      drawCrescent(ctx, w * 0.55, h * 0.45, h * 0.22, '#fff', '#01411c');
      drawStar(ctx, w * 0.68, h * 0.32, h * 0.08, '#fff');
    }},
  { name: 'Filipinas', code: 'PH', continent: 'Ásia', difficulty: 3,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#0038a8'; ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = '#ce1126'; ctx.fillRect(0, h * 0.5, w, h * 0.5 + 1);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w * 0.45, h * 0.5);
      ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      drawCircle(ctx, w * 0.13, h * 0.5, h * 0.06, '#fcd116');
    }},
  { name: 'Vietnã', code: 'VN', continent: 'Ásia', difficulty: 3,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#da251d'; ctx.fillRect(0, 0, w, h);
      drawStar(ctx, w * 0.5, h * 0.5, h * 0.25, '#ffff00');
    }},
  { name: 'Bangladesh', code: 'BD', continent: 'Ásia', difficulty: 3,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#006a4e'; ctx.fillRect(0, 0, w, h);
      drawCircle(ctx, w * 0.45, h * 0.5, h * 0.25, '#f42a41');
    }},
  { name: 'Suíça', code: 'CH', continent: 'Europa', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#ff0000'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      ctx.fillRect(w * 0.38, h * 0.2, w * 0.24, h * 0.6);
      ctx.fillRect(w * 0.2, h * 0.38, w * 0.6, h * 0.24);
    }},
  { name: 'Dinamarca', code: 'DK', continent: 'Europa', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#c8102e'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      ctx.fillRect(w * 0.25, 0, w * 0.1, h);
      ctx.fillRect(0, h * 0.4, w, h * 0.2);
    }},
  { name: 'Finlândia', code: 'FI', continent: 'Europa', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#003580';
      ctx.fillRect(w * 0.25, 0, w * 0.1, h);
      ctx.fillRect(0, h * 0.4, w, h * 0.2);
    }},
  { name: 'Ucrânia', code: 'UA', continent: 'Europa', difficulty: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#0057b7'; ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = '#ffd700'; ctx.fillRect(0, h * 0.5, w, h * 0.5 + 1);
    }},
  { name: 'Marrocos', code: 'MA', continent: 'África', difficulty: 3,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#c1272d'; ctx.fillRect(0, 0, w, h);
      drawStar(ctx, w * 0.5, h * 0.5, h * 0.22, '#006233');
    }},
  { name: 'Líbia', code: 'LY', continent: 'África', difficulty: 3,
    draw: (ctx, w, h) => {
      const sh = h / 6;
      ctx.fillStyle = '#e70013'; ctx.fillRect(0, 0, w, sh);
      ctx.fillStyle = '#000'; ctx.fillRect(0, sh, w, sh * 4);
      ctx.fillStyle = '#239e46'; ctx.fillRect(0, sh * 5, w, sh + 1);
      drawCrescent(ctx, w * 0.48, h * 0.5, h * 0.15, '#fff', '#000');
      drawStar(ctx, w * 0.58, h * 0.5, h * 0.08, '#fff');
    }},
  { name: 'Cuba', code: 'CU', continent: 'América do Norte', difficulty: 3,
    draw: (ctx, w, h) => {
      const sh = h / 5;
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#002a8f' : '#fff';
        ctx.fillRect(0, sh * i, w, sh + 1);
      }
      ctx.fillStyle = '#ce1126';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w * 0.35, h * 0.5);
      ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      drawStar(ctx, w * 0.12, h * 0.5, h * 0.1, '#fff');
    }},
  { name: 'Jamaica', code: 'JM', continent: 'América do Norte', difficulty: 3,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#009b3a'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w * 0.5, h * 0.5);
      ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, h); ctx.lineTo(w * 0.5, h * 0.5);
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fed100'; ctx.lineWidth = h * 0.06;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke();
    }},
  { name: 'Venezuela', code: 'VE', continent: 'América do Sul', difficulty: 2,
    draw: (ctx, w, h) => {
      stripe3H('#ffcc00', '#003893', '#ce1126')(ctx, w, h);
    }},
  { name: 'Bolívia', code: 'BO', continent: 'América do Sul', difficulty: 3,
    draw: stripe3H('#d52b1e', '#f9e300', '#007934') },
  { name: 'Equador', code: 'EC', continent: 'América do Sul', difficulty: 3,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#ffdd00'; ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = '#003399'; ctx.fillRect(0, h * 0.5, w, h * 0.25);
      ctx.fillStyle = '#d30000'; ctx.fillRect(0, h * 0.75, w, h * 0.25 + 1);
    }},
  { name: 'Paraguai', code: 'PY', continent: 'América do Sul', difficulty: 3,
    draw: (ctx, w, h) => {
      stripe3H('#d52b1e', '#fff', '#0038a8')(ctx, w, h);
      drawCircle(ctx, w * 0.5, h * 0.5, h * 0.1, '#ffcc00');
    }},
  { name: 'Arábia Saudita', code: 'SA', continent: 'Ásia', difficulty: 3,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#006c35'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff'; ctx.font = `bold ${h * 0.18}px serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('لا إله إلا الله', w * 0.5, h * 0.4);
      // sword
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.25, h * 0.7); ctx.lineTo(w * 0.75, h * 0.7);
      ctx.stroke();
    }},
];
