// One little person of the crowd, drawn from curves with its feet at (0, 0), about 12 tall. The game's stage draws them
// once into a sheet of pictures (its draw.ts); the survey page draws them as it goes (components/ask/scene.ts).
export const drawPerson = (c: CanvasRenderingContext2D, fill: string, pose: "stand" | "shrug" | "up"): void => {
  c.fillStyle = fill;
  c.strokeStyle = fill;
  c.lineCap = "round";
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(0, -9, 2.7, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(-3.4, 0);
  c.lineTo(-3.4, -3);
  c.quadraticCurveTo(-3.4, -6, 0, -6);
  c.quadraticCurveTo(3.4, -6, 3.4, -3);
  c.lineTo(3.4, 0);
  c.closePath();
  c.fill();
  if (pose === "stand") return;
  c.beginPath();
  for (const side of [-1, 1]) {
    c.moveTo(side * 2.5, -4.2);
    if (pose === "up") c.lineTo(side * 5.4, -12);
    else {
      c.lineTo(side * 5.2, -2.8);
      c.lineTo(side * 7, -5.4);
    }
  }
  c.stroke();
};
