// ====================== INICIALIZAÇÃO DA SALA ======================
var room = HBInit({
    roomName: "🌐 HSBR | Real Soccer x5 🌐",
    maxPlayers: 20,
    public: true,
    geo: { code: "br", lat: -30.0346, lon: -51.2177 },
    noPlayer: true
});

var maxTeamSize = 5;
var scoreLimit = 3;
var timeLimit = 5; // minutos

room.setTeamsLock(true);
room.setDefaultStadium("Huge");

var game = {
    time: 0,
    ballRadius: 10,
    powershotID: 0,
    powershotCounter: 0,
    powershotTrigger: false,
    rsCorner: false,
    rsGoalKick: false,
    rsTimer: 0,
    rsActive: false,
    rsTouchTeam: 0,
    outStatus: "",
    throwinKicked: false
};

var powerShotMode = true;
var allowPublicAdmin = true;

// ====================== FUNÇÕES AUXILIARES ======================
function pointDistance(p1, p2) {
    var dx = p1.x - p2.x;
    var dy = p1.y - p2.y;
    return Math.sqrt(dx*dx + dy*dy);
}

function announce(msg, targetId, color = 0xFFFD82, style = "bold", sound = 0) {
    room.sendAnnouncement(msg, targetId, color, style, sound);
}

// ====================== POWERSHOT ======================
function handleBallTouch() {
    var ballPosition = room.getBallPosition();
    if (!ballPosition) return; // evita erro antes do jogo começar

    var players = room.getPlayerList();
    var ballRadius = game.ballRadius;
    var playerRadius = 15;
    var triggerDistance = ballRadius + playerRadius + 0.01;

    for (var i = 0; i < players.length; i++) {
        var player = players[i];
        if (!player.position) continue;

        var distanceToBall = pointDistance(player.position, ballPosition);

        // TOQUE NA BOLA
        if (distanceToBall < triggerDistance) {
            game.rsTouchTeam = player.team;
            game.throwinKicked = false;

            // POWERSHOT
            if (!game.rsCorner && !game.rsGoalKick && game.outStatus != "blueThrow" && game.outStatus != "redThrow" && powerShotMode) {
                if (game.powershotID != player.id) {
                    game.powershotID = player.id;
                    game.powershotTrigger = false;
                    game.powershotCounter = 0;
                } else {
                    game.powershotCounter++;
                    if (game.powershotCounter > 100 && !game.powershotTrigger) {
                        room.setDiscProperties(0, {invMass: 2});
                        announce("⚡ POWERSHOT ATIVADO!", game.powershotID, 0x33dd33, "bold", 1);
                        game.powershotTrigger = true;
                    }
                }
            }
        }

        // CANCELAR POWERSHOT
        if (distanceToBall > triggerDistance + 3 && player.id == game.powershotID && game.powershotTrigger && powerShotMode) {
            game.powershotTrigger = false;
            game.powershotCounter = 0;
            game.powershotID = 0;
            room.setDiscProperties(0, {invMass: 1.05});
            announce("⚡ POWERSHOT CANCELADO!", player.id, 0xdd3333, "bold", 2);
        }
    }
}

// ====================== AUTO-START E AUTO-RESTART ======================
room.onPlayerJoin = function(player) {
    autoAssignTeams();
    if(!game.rsActive && room.getPlayerList().length >= 1) {
        room.startGame();
        game.rsActive = true;
        announce("🏁 Jogo iniciado automaticamente!", null, 0x33dd33);
    }
};

room.onGameEnd = function() {
    game.rsActive = false;
    announce("🔄 Próximo jogo iniciando...", null, 0x33dd33);
    setTimeout(()=> {
        let players = room.getPlayerList();
        if(players.length >= 1) {
            autoAssignTeams();
            room.startGame();
            game.rsActive = true;
            announce("🏁 Jogo reiniciado automaticamente!", null, 0x33dd33);
        }
    }, 3000);
};

// ====================== DISTRIBUIÇÃO E BALANCEAMENTO DE TIMES ======================
function autoAssignTeams() {
    let players = room.getPlayerList().filter(p => !p.admin);
    let redCount = players.filter(p => p.team == 1).length;
    let blueCount = players.filter(p => p.team == 2).length;

    players.forEach(p => {
        if(p.team == 0) {
            if(redCount <= blueCount) { room.setPlayerTeam(p.id, 1); redCount++; }
            else { room.setPlayerTeam(p.id, 2); blueCount++; }
        }
    });
}

// Auto-balance
setInterval(() => {
    let players = room.getPlayerList().filter(p => !p.admin);
    let red = players.filter(p => p.team == 1);
    let blue = players.filter(p => p.team == 2);

    if(red.length - blue.length > 1) {
        let mover = red[red.length-1];
        room.setPlayerTeam(mover.id, 2);
        announce("🔄 Auto-balance: " + mover.name + " movido para azul");
    } else if(blue.length - red.length > 1) {
        let mover = blue[blue.length-1];
        room.setPlayerTeam(mover.id, 1);
        announce("🔄 Auto-balance: " + mover.name + " movido para vermelho");
    }
}, 5000);

// ====================== REPOSIÇÕES (LATERAL, ESCANTEIO, TIRO DE META) ======================
function handleBallOut() {
    var ball = room.getBallPosition();
    if(!ball) return;

    // lateral
    if(ball.x > 900) { game.outStatus = "blueThrow"; announce("➡ Lateral para azul"); }
    else if(ball.x < -900) { game.outStatus = "redThrow"; announce("⬅ Lateral para vermelho"); }

    // escanteio
    if(ball.y > 500) { game.rsCorner = true; announce("⚽ Escanteio para vermelho"); }
    else if(ball.y < -500) { game.rsCorner = true; announce("⚽ Escanteio para azul"); }

    // tiro de meta
    if(ball.y > 600) { game.rsGoalKick = true; announce("🥅 Tiro de meta para azul"); }
    else if(ball.y < -600) { game.rsGoalKick = true; announce("🥅 Tiro de meta para vermelho"); }
}

// ====================== LOOP PRINCIPAL ======================
setInterval(() => {
    handleBallTouch();
    handleBallOut();
}, 50);
