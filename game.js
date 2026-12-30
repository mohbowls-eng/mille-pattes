(function () {
  'use strict';

  var canvas = document.getElementById('gameCanvas');
  var startButton = document.getElementById('startButton');
  var controls = document.getElementById('controls');
  var leftButton = document.getElementById('leftButton');
  var shootButton = document.getElementById('shootButton');
  var rightButton = document.getElementById('rightButton');
  var scoreElement = document.getElementById('score');
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;

  if (!ctx) {
    startButton.innerHTML = 'Navigateur incompatible';
    startButton.disabled = true;
    return;
  }

  var WIDTH = canvas.width;
  var HEIGHT = canvas.height;
  var GROUND_Y = HEIGHT - 60;
  var playing = false;
  var score = 0;
  var lastTime = 0;
  var spawnTimer = 0;
  var keys = { left: false, right: false, shoot: false };
  var millipede = { x: WIDTH / 2, y: GROUND_Y - 30, speed: 320, direction: 1, shootCooldown: 0 };
  var bugs = [];
  var shots = [];
  var particles = [];
  var bugColors = ['#e76f51', '#9b5de5', '#f15bb5', '#00bbf9', '#fee440'];

  function addEvent(element, name, handler) {
    if (element.addEventListener) {
      element.addEventListener(name, handler, false);
    } else if (element.attachEvent) {
      element.attachEvent('on' + name, handler);
    }
  }

  function preventDefault(event) {
    if (event.preventDefault) {
      event.preventDefault();
    } else {
      event.returnValue = false;
    }
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function random(min, max) {
    return min + Math.random() * (max - min);
  }

  function distanceSquared(x1, y1, x2, y2) {
    var dx = x1 - x2;
    var dy = y1 - y2;
    return dx * dx + dy * dy;
  }

  function updateScore() {
    scoreElement.innerHTML = 'Étoiles : ' + score;
  }

  function spawnBug() {
    bugs.push({
      x: random(100, WIDTH - 100),
      y: -40,
      speed: random(35, 55),
      horizontalSpeed: random(40, 75),
      direction: Math.random() < 0.5 ? -1 : 1,
      phase: random(0, Math.PI * 2),
      segments: 6 + Math.floor(random(0, 4)),
      color: bugColors[Math.floor(random(0, bugColors.length))]
    });
  }

  function getBugSegments(bug) {
    var segments = [];
    for (var i = 0; i < bug.segments; i++) {
      segments.push({
        x: bug.x - bug.direction * i * 22,
        y: bug.y + Math.sin(bug.phase + i * 0.7) * 8
      });
    }
    return segments;
  }

  function shoot() {
    if (!playing || millipede.shootCooldown > 0) {
      return;
    }
    shots.push({ x: millipede.x, y: millipede.y - 45, speed: 520 });
    millipede.shootCooldown = 0.25;
  }

  function hitBug(bug, x, y) {
    score += 1;
    updateScore();
    for (var i = 0; i < 12; i++) {
      particles.push({
        x: x,
        y: y,
        vx: random(-120, 120),
        vy: random(-180, -40),
        life: random(0.4, 0.8),
        color: bug.color
      });
    }
  }

  function resetGame() {
    score = 0;
    bugs = [];
    shots = [];
    particles = [];
    spawnTimer = 0.5;
    millipede.x = WIDTH / 2;
    millipede.direction = 1;
    millipede.shootCooldown = 0;
    keys.left = false;
    keys.right = false;
    keys.shoot = false;
    updateScore();
  }

  function startGame() {
    resetGame();
    playing = true;
    startButton.style.display = 'none';
    controls.style.display = 'block';
    lastTime = 0;
  }

  function directionKey(event) {
    var code = event.keyCode || event.which;
    var key = event.key;
    if (code === 37 || key === 'ArrowLeft' || key === 'Left' || code === 65 || key === 'a' || key === 'A') {
      return 'left';
    }
    if (code === 39 || key === 'ArrowRight' || key === 'Right' || code === 68 || key === 'd' || key === 'D') {
      return 'right';
    }
    return null;
  }

  function isShootKey(event) {
    var code = event.keyCode || event.which;
    return code === 32 || event.key === ' ' || event.key === 'Spacebar';
  }

  function onKeyDown(event) {
    if (!playing) {
      return;
    }
    var direction = directionKey(event);
    if (direction) {
      keys[direction] = true;
      preventDefault(event);
      return;
    }
    if (isShootKey(event)) {
      keys.shoot = true;
      preventDefault(event);
    }
  }

  function onKeyUp(event) {
    if (!playing) {
      return;
    }
    var direction = directionKey(event);
    if (direction) {
      keys[direction] = false;
      preventDefault(event);
      return;
    }
    if (isShootKey(event)) {
      keys.shoot = false;
      preventDefault(event);
    }
  }

  function bindHold(button, action) {
    function press(event) {
      keys[action] = true;
      if (action === 'shoot') {
        shoot();
      }
      preventDefault(event);
    }

    function release(event) {
      keys[action] = false;
      preventDefault(event);
    }

    addEvent(button, 'mousedown', press);
    addEvent(button, 'mouseup', release);
    addEvent(button, 'mouseleave', release);
    addEvent(button, 'touchstart', press);
    addEvent(button, 'touchend', release);
    addEvent(button, 'touchcancel', release);
  }

  function update(dt) {
    if (!playing) {
      return;
    }

    var direction = 0;
    if (keys.left) {
      direction -= 1;
    }
    if (keys.right) {
      direction += 1;
    }
    if (direction !== 0) {
      millipede.x += direction * millipede.speed * dt;
      millipede.direction = direction;
    }
    millipede.x = clamp(millipede.x, 70, WIDTH - 70);
    millipede.shootCooldown = Math.max(0, millipede.shootCooldown - dt);

    if (keys.shoot) {
      shoot();
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      if (bugs.length < 5) {
        spawnBug();
      }
      spawnTimer = random(2.5, 4);
    }

    var i;
    var j;
    var k;
    var bug;
    var shot;

    for (i = bugs.length - 1; i >= 0; i--) {
      bug = bugs[i];
      bug.y += bug.speed * dt;
      bug.x += bug.direction * bug.horizontalSpeed * dt;
      bug.phase += dt * 4;
      if (bug.x < 80 || bug.x > WIDTH - 80) {
        bug.direction *= -1;
        bug.x = clamp(bug.x, 80, WIDTH - 80);
      }
      if (bug.y > GROUND_Y + 20) {
        bugs.splice(i, 1);
      }
    }

    for (i = shots.length - 1; i >= 0; i--) {
      shot = shots[i];
      shot.y -= shot.speed * dt;
      if (shot.y < -10) {
        shots.splice(i, 1);
        continue;
      }
      var hit = false;
      for (j = bugs.length - 1; j >= 0; j--) {
        bug = bugs[j];
        var segments = getBugSegments(bug);
        for (k = 0; k < segments.length; k++) {
          if (distanceSquared(shot.x, shot.y, segments[k].x, segments[k].y) < 576) {
            hitBug(bug, segments[k].x, segments[k].y);
            bugs.splice(j, 1);
            hit = true;
            break;
          }
        }
        if (hit) {
          break;
        }
      }
      if (hit) {
        shots.splice(i, 1);
      }
    }

    for (i = particles.length - 1; i >= 0; i--) {
      var particle = particles[i];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 300 * dt;
      particle.life -= dt;
      if (particle.life <= 0) {
        particles.splice(i, 1);
      }
    }
  }

  function drawCloud(x, y, scale) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 28 * scale, 0, Math.PI * 2);
    ctx.arc(x + 32 * scale, y + 8 * scale, 36 * scale, 0, Math.PI * 2);
    ctx.arc(x + 70 * scale, y, 28 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFlower(x, y, color) {
    ctx.strokeStyle = '#38a169';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 24);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y - 30, 8, 0, Math.PI * 2);
    ctx.arc(x - 10, y - 24, 8, 0, Math.PI * 2);
    ctx.arc(x + 10, y - 24, 8, 0, Math.PI * 2);
    ctx.arc(x, y - 18, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(x, y - 24, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBackground() {
    ctx.fillStyle = '#bde0fe';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    drawCloud(90, 90, 1);
    drawCloud(570, 70, 0.8);
    ctx.fillStyle = '#95d5b2';
    ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
    ctx.fillStyle = '#74c69d';
    ctx.fillRect(0, GROUND_Y + 20, WIDTH, HEIGHT - GROUND_Y - 20);
    drawFlower(90, GROUND_Y + 45, '#f15bb5');
    drawFlower(710, GROUND_Y + 45, '#9b5de5');
    drawFlower(400, GROUND_Y + 50, '#e76f51');
  }

  function drawMillipede() {
    var x = millipede.x;
    var y = millipede.y;
    var direction = millipede.direction;
    var i;

    for (i = 8; i >= 0; i--) {
      var segmentX = x - direction * i * 12;
      var segmentY = y + Math.sin(i * 0.8) * 3;
      ctx.strokeStyle = '#6a4c93';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(segmentX, segmentY + 10);
      ctx.lineTo(segmentX - 6, segmentY + 22);
      ctx.moveTo(segmentX, segmentY + 10);
      ctx.lineTo(segmentX + 6, segmentY + 22);
      ctx.stroke();
      ctx.fillStyle = i % 2 === 0 ? '#ffb703' : '#fb8500';
      ctx.beginPath();
      ctx.arc(segmentX, segmentY, 14 - i * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(x + direction * 8, y - 4, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(x + direction * 14, y - 10, 3, 0, Math.PI * 2);
    ctx.arc(x + direction * 4, y - 12, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#6a4c93';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + direction * 12, y - 18);
    ctx.lineTo(x + direction * 20, y - 32);
    ctx.moveTo(x + direction * 4, y - 20);
    ctx.lineTo(x + direction * 2, y - 36);
    ctx.stroke();
  }

  function drawBug(bug) {
    var segments = getBugSegments(bug);
    var i;
    for (i = segments.length - 1; i >= 0; i--) {
      var segment = segments[i];
      ctx.strokeStyle = '#5f0f40';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(segment.x, segment.y + 8);
      ctx.lineTo(segment.x - 5, segment.y + 18);
      ctx.moveTo(segment.x, segment.y + 8);
      ctx.lineTo(segment.x + 5, segment.y + 18);
      ctx.stroke();
      ctx.fillStyle = bug.color;
      ctx.beginPath();
      ctx.arc(segment.x, segment.y, Math.max(6, 12 - i * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }

    var head = segments[0];
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(head.x - 5, head.y - 5, 4, 0, Math.PI * 2);
    ctx.arc(head.x + 5, head.y - 5, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(head.x - 5, head.y - 5, 2, 0, Math.PI * 2);
    ctx.arc(head.x + 5, head.y - 5, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShot(shot) {
    ctx.fillStyle = '#ffb703';
    ctx.strokeStyle = '#fb8500';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function drawParticles() {
    for (var i = 0; i < particles.length; i++) {
      var particle = particles[i];
      ctx.globalAlpha = Math.max(0, particle.life * 2);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawStartMessage() {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(120, 170, 560, 190);
    ctx.fillStyle = '#e76f51';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('MILLE-PATTES', WIDTH / 2, 240);
    ctx.fillStyle = '#3b2f2f';
    ctx.font = '24px Arial';
    ctx.fillText('Appuie sur JOUER !', WIDTH / 2, 295);
    ctx.font = '20px Arial';
    ctx.fillText('← → pour bouger  •  ESPACE pour tirer', WIDTH / 2, 335);
  }

  function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();
    for (var i = 0; i < bugs.length; i++) {
      drawBug(bugs[i]);
    }
    for (var j = 0; j < shots.length; j++) {
      drawShot(shots[j]);
    }
    drawMillipede();
    drawParticles();
    if (!playing) {
      drawStartMessage();
    }
  }

  function frame(time) {
    if (!lastTime) {
      lastTime = time;
    }
    var dt = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;
    update(dt);
    draw();
    requestFrame(frame);
  }

  function requestFrame(callback) {
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(callback);
    } else if (window.webkitRequestAnimationFrame) {
      window.webkitRequestAnimationFrame(callback);
    } else if (window.mozRequestAnimationFrame) {
      window.mozRequestAnimationFrame(callback);
    } else {
      window.setTimeout(function () {
        callback(new Date().getTime());
      }, 16);
    }
  }

  addEvent(startButton, 'click', startGame);
  addEvent(document, 'keydown', onKeyDown);
  addEvent(document, 'keyup', onKeyUp);
  bindHold(leftButton, 'left');
  bindHold(rightButton, 'right');
  bindHold(shootButton, 'shoot');

  draw();
  requestFrame(frame);
}());
