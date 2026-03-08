// ========== КОНСТАНТЫ ==========
const BOARD_SIZE = 8;
const INITIAL_TIME = 300; // 5 минут в секундах

// ========== КЛАСС ИГРЫ ==========
class CheckersGame {
    constructor() {
        this.board = [];
        this.selectedPiece = null;
        this.currentPlayer = 'white';
        this.playerSide = null;
        this.gameStarted = false;
        this.isPaused = false;
        this.whiteTime = INITIAL_TIME;
        this.blackTime = INITIAL_TIME;
        this.timerInterval = null;
        this.initBoard();
        this.renderBoard();
        this.showSideSelection();
    }

    // Инициализация доски
    initBoard() {
        this.board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null));
        
        // Расставляем черные шашки (верх)
        for (let row = 0; row < 3; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                if ((row + col) % 2 === 1) {
                    this.board[row][col] = { color: 'black', isKing: false };
                }
            }
        }
        
        // Расставляем белые шашки (низ)
        for (let row = 5; row < 8; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                if ((row + col) % 2 === 1) {
                    this.board[row][col] = { color: 'white', isKing: false };
                }
            }
        }
    }

    // Отрисовка доски
    renderBoard() {
        const boardElement = document.getElementById('board');
        boardElement.innerHTML = '';
        
        // Поворот доски если игрок играет за черных
        if (this.playerSide === 'black') {
            boardElement.classList.add('rotated');
        } else {
            boardElement.classList.remove('rotated');
        }
        
        for (let row = 0; row < BOARD_SIZE; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                const cell = document.createElement('div');
                cell.className = `cell ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
                cell.dataset.row = row;
                cell.dataset.col = col;
                
                const piece = this.board[row][col];
                if (piece) {
                    const pieceElement = document.createElement('div');
                    pieceElement.className = `piece ${piece.color}${piece.isKing ? ' king' : ''}`;
                    cell.appendChild(pieceElement);
                }
                
                cell.addEventListener('click', () => this.handleCellClick(row, col));
                boardElement.appendChild(cell);
            }
        }
        
        this.updateScore();
    }

    // Обработка клика по клетке
    handleCellClick(row, col) {
        if (!this.gameStarted || this.isPaused) return;
        if (this.currentPlayer !== this.playerSide) return;

        const piece = this.board[row][col];
        
        if (this.selectedPiece) {
            // Попытка сделать ход
            if (this.tryMove(this.selectedPiece.row, this.selectedPiece.col, row, col)) {
                this.selectedPiece = null;
                this.clearHighlights();
                
                // Проверка на победу
                if (this.checkWin()) return;
                
                // Ход бота
                this.switchPlayer();
                setTimeout(() => this.botMove(), 500);
            } else if (piece && piece.color === this.currentPlayer) {
                // Выбор другой шашки
                this.selectedPiece = { row, col };
                this.highlightPossibleMoves(row, col);
            } else {
                this.selectedPiece = null;
                this.clearHighlights();
            }
        } else if (piece && piece.color === this.currentPlayer) {
            // Выбор шашки
            this.selectedPiece = { row, col };
            this.highlightPossibleMoves(row, col);
        }
    }

    // Подсветка возможных ходов
    highlightPossibleMoves(row, col) {
        this.clearHighlights();
        
        const cells = document.querySelectorAll('.cell');
        cells[row * BOARD_SIZE + col].classList.add('selected');
        
        const moves = this.getAllPossibleMoves(row, col);
        moves.forEach(move => {
            cells[move.toRow * BOARD_SIZE + move.toCol].classList.add('possible');
        });
    }

    // Очистка подсветки
    clearHighlights() {
        document.querySelectorAll('.cell').forEach(cell => {
            cell.classList.remove('selected', 'possible');
        });
    }

    // Получение всех возможных ходов для шашки
    getAllPossibleMoves(row, col) {
        const piece = this.board[row][col];
        if (!piece) return [];
        
        const moves = [];
        const captures = this.getCapturesForPiece(row, col);
        
        if (captures.length > 0) {
            return captures;
        }
        
        // Обычные ходы
        if (piece.isKing) {
            // Дамка: может ходить на любое расстояние по диагонали
            const directions = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
            
            for (const [dr, dc] of directions) {
                let distance = 1;
                
                while (true) {
                    const newRow = row + dr * distance;
                    const newCol = col + dc * distance;
                    
                    if (!this.isValidPosition(newRow, newCol)) break;
                    
                    if (this.board[newRow][newCol]) break; // Встретили шашку
                    
                    moves.push({ toRow: newRow, toCol: newCol, isCapture: false });
                    distance++;
                }
            }
        } else {
            // Обычная шашка: ходит только вперед на 1 клетку
            const directions = piece.color === 'white' ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
            
            for (const [dr, dc] of directions) {
                const newRow = row + dr;
                const newCol = col + dc;
                
                if (this.isValidPosition(newRow, newCol) && !this.board[newRow][newCol]) {
                    moves.push({ toRow: newRow, toCol: newCol, isCapture: false });
                }
            }
        }
        
        return moves;
    }

    // Получение возможных взятий для шашки
    getCapturesForPiece(row, col) {
        const captures = [];
        const piece = this.board[row][col];
        if (!piece) return captures;
        
        const directions = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
        
        if (piece.isKing) {
            // Дамка: может брать на любое расстояние
            for (const [dr, dc] of directions) {
                let distance = 1;
                let foundEnemy = false;
                let enemyRow = -1;
                let enemyCol = -1;
                
                while (true) {
                    const checkRow = row + dr * distance;
                    const checkCol = col + dc * distance;
                    
                    if (!this.isValidPosition(checkRow, checkCol)) break;
                    
                    const checkPiece = this.board[checkRow][checkCol];
                    
                    if (checkPiece) {
                        if (!foundEnemy && checkPiece.color !== piece.color) {
                            // Нашли вражескую шашку
                            foundEnemy = true;
                            enemyRow = checkRow;
                            enemyCol = checkCol;
                        } else {
                            // Вторая шашка на пути - стоп
                            break;
                        }
                    } else if (foundEnemy) {
                        // Пустая клетка после врага - можем приземлиться
                        captures.push({
                            toRow: checkRow,
                            toCol: checkCol,
                            isCapture: true,
                            capturedRow: enemyRow,
                            capturedCol: enemyCol
                        });
                    }
                    
                    distance++;
                }
            }
        } else {
            // Обычная шашка: может брать в любом направлении (включая назад)
            for (const [dr, dc] of directions) {
                const jumpRow = row + dr;
                const jumpCol = col + dc;
                const landRow = row + dr * 2;
                const landCol = col + dc * 2;
                
                if (this.isValidPosition(landRow, landCol)) {
                    const jumpPiece = this.board[jumpRow][jumpCol];
                    const landPiece = this.board[landRow][landCol];
                    
                    if (jumpPiece && jumpPiece.color !== piece.color && !landPiece) {
                        captures.push({ 
                            toRow: landRow, 
                            toCol: landCol, 
                            isCapture: true,
                            capturedRow: jumpRow,
                            capturedCol: jumpCol
                        });
                    }
                }
            }
        }
        
        return captures;
    }

    // Попытка сделать ход
    tryMove(fromRow, fromCol, toRow, toCol) {
        const moves = this.getAllPossibleMoves(fromRow, fromCol);
        const move = moves.find(m => m.toRow === toRow && m.toCol === toCol);
        
        if (!move) return false;
        
        // Проверка обязательного взятия
        const allCaptures = this.getAllCaptures(this.currentPlayer);
        if (allCaptures.length > 0 && !move.isCapture) return false;
        
        this.makeMove(fromRow, fromCol, toRow, toCol, move.isCapture, move.capturedRow, move.capturedCol);
        
        // Проверка на множественное взятие
        if (move.isCapture) {
            const nextCaptures = this.getCapturesForPiece(toRow, toCol);
            if (nextCaptures.length > 0) {
                this.selectedPiece = { row: toRow, col: toCol };
                this.highlightPossibleMoves(toRow, toCol);
                this.renderBoard();
                return false; // Не переключаем игрока
            }
        }
        
        return true;
    }

    // Выполнение хода
    makeMove(fromRow, fromCol, toRow, toCol, isCapture, capturedRow, capturedCol) {
        const piece = this.board[fromRow][fromCol];
        this.board[toRow][toCol] = piece;
        this.board[fromRow][fromCol] = null;
        
        if (isCapture) {
            this.board[capturedRow][capturedCol] = null;
        }
        
        // Превращение в дамку
        if (!piece.isKing) {
            if ((piece.color === 'white' && toRow === 0) || 
                (piece.color === 'black' && toRow === 7)) {
                piece.isKing = true;
            }
        }
        
        this.renderBoard();
    }

    // Получение всех возможных взятий для игрока
    getAllCaptures(player) {
        const captures = [];
        for (let row = 0; row < BOARD_SIZE; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                const piece = this.board[row][col];
                if (piece && piece.color === player) {
                    const pieceCaptures = this.getCapturesForPiece(row, col);
                    pieceCaptures.forEach(cap => {
                        captures.push({ fromRow: row, fromCol: col, ...cap });
                    });
                }
            }
        }
        return captures;
    }

    // Получение всех возможных ходов для игрока
    getAllPlayerMoves(player) {
        const moves = [];
        for (let row = 0; row < BOARD_SIZE; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                const piece = this.board[row][col];
                if (piece && piece.color === player) {
                    const pieceMoves = this.getAllPossibleMoves(row, col);
                    pieceMoves.forEach(move => {
                        moves.push({ fromRow: row, fromCol: col, ...move });
                    });
                }
            }
        }
        return moves;
    }

    // Ход бота (AI)
    botMove() {
        if (this.currentPlayer === this.playerSide || !this.gameStarted || this.isPaused) return;
        
        const bestMove = this.getBestMove(this.currentPlayer, 3); // Глубина 3
        
        if (bestMove) {
            this.makeMove(
                bestMove.fromRow, 
                bestMove.fromCol, 
                bestMove.toRow, 
                bestMove.toCol,
                bestMove.isCapture,
                bestMove.capturedRow,
                bestMove.capturedCol
            );
            
            // Проверка на множественное взятие
            if (bestMove.isCapture) {
                const nextCaptures = this.getCapturesForPiece(bestMove.toRow, bestMove.toCol);
                if (nextCaptures.length > 0) {
                    setTimeout(() => this.botMove(), 500);
                    return;
                }
            }
            
            if (this.checkWin()) return;
            this.switchPlayer();
        }
    }

    // Алгоритм minimax для AI
    getBestMove(player, depth) {
        const moves = this.getAllPlayerMoves(player);
        if (moves.length === 0) return null;
        
        let bestScore = -Infinity;
        let bestMove = null;
        
        for (const move of moves) {
            const score = this.evaluateMove(move, player, depth);
            if (score > bestScore) {
                bestScore = score;
                bestMove = move;
            }
        }
        
        return bestMove;
    }

    // Оценка хода
    evaluateMove(move, player, depth) {
        // Сохраняем состояние
        const boardCopy = JSON.parse(JSON.stringify(this.board));
        
        // Делаем ход
        this.makeMove(
            move.fromRow, 
            move.fromCol, 
            move.toRow, 
            move.toCol,
            move.isCapture,
            move.capturedRow,
            move.capturedCol
        );
        
        let score;
        if (depth === 0) {
            score = this.evaluateBoard(player);
        } else {
            const opponent = player === 'white' ? 'black' : 'white';
            const opponentMove = this.getBestMove(opponent, depth - 1);
            if (opponentMove) {
                score = -this.evaluateMove(opponentMove, opponent, depth - 1);
            } else {
                score = this.evaluateBoard(player);
            }
        }
        
        // Восстанавливаем состояние
        this.board = boardCopy;
        this.renderBoard();
        
        return score;
    }

    // Оценка позиции на доске
    evaluateBoard(player) {
        let score = 0;
        
        for (let row = 0; row < BOARD_SIZE; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                const piece = this.board[row][col];
                if (!piece) continue;
                
                let pieceValue = piece.isKing ? 30 : 10;
                
                // Бонус за позицию (центр и продвижение)
                const centerBonus = (3 - Math.abs(3.5 - row)) + (3 - Math.abs(3.5 - col));
                pieceValue += centerBonus * 0.5;
                
                if (piece.color === player) {
                    score += pieceValue;
                } else {
                    score -= pieceValue;
                }
            }
        }
        
        return score;
    }

    // Переключение игрока
    switchPlayer() {
        this.currentPlayer = this.currentPlayer === 'white' ? 'black' : 'white';
        this.updateStatus();
    }

    // Проверка на победу
    checkWin() {
        const whitePieces = this.countPieces('white');
        const blackPieces = this.countPieces('black');
        
        if (whitePieces === 0) {
            this.endGame('Черные победили!');
            return true;
        }
        
        if (blackPieces === 0) {
            this.endGame('Белые победили!');
            return true;
        }
        
        // Проверка на отсутствие ходов
        if (this.getAllPlayerMoves(this.currentPlayer).length === 0) {
            const winner = this.currentPlayer === 'white' ? 'Черные' : 'Белые';
            this.endGame(`${winner} победили! (нет ходов)`);
            return true;
        }
        
        return false;
    }

    // Подсчет шашек
    countPieces(color) {
        let count = 0;
        for (let row = 0; row < BOARD_SIZE; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                if (this.board[row][col] && this.board[row][col].color === color) {
                    count++;
                }
            }
        }
        return count;
    }

    // Обновление счета
    updateScore() {
        document.getElementById('whiteScore').textContent = this.countPieces('white');
        document.getElementById('blackScore').textContent = this.countPieces('black');
    }

    // Проверка валидности позиции
    isValidPosition(row, col) {
        return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
    }

    // Обновление статуса
    updateStatus() {
        const status = document.getElementById('status');
        if (!this.gameStarted) {
            status.textContent = 'Выберите сторону';
        } else if (this.isPaused) {
            status.textContent = 'Пауза';
        } else {
            const currentText = this.currentPlayer === 'white' ? 'Белые' : 'Черные';
            const playerText = this.currentPlayer === this.playerSide ? ' (Вы)' : ' (Бот)';
            status.textContent = `Ход: ${currentText}${playerText}`;
        }
        
        // Обновление таймеров
        document.getElementById('whiteTimer').classList.toggle('active', 
            this.currentPlayer === 'white' && this.gameStarted && !this.isPaused);
        document.getElementById('blackTimer').classList.toggle('active', 
            this.currentPlayer === 'black' && this.gameStarted && !this.isPaused);
    }

    // Таймер
    startTimer() {
        if (this.timerInterval) clearInterval(this.timerInterval);
        
        this.timerInterval = setInterval(() => {
            if (!this.gameStarted || this.isPaused) return;
            
            if (this.currentPlayer === 'white') {
                this.whiteTime--;
                if (this.whiteTime <= 0) {
                    this.endGame('Черные победили! (время вышло)');
                    return;
                }
            } else {
                this.blackTime--;
                if (this.blackTime <= 0) {
                    this.endGame('Белые победили! (время вышло)');
                    return;
                }
            }
            
            this.updateTimerDisplay();
        }, 1000);
    }

    // Обновление отображения таймера
    updateTimerDisplay() {
        const formatTime = (seconds) => {
            const mins = Math.floor(seconds / 60);
            const secs = seconds % 60;
            return `${mins}:${secs.toString().padStart(2, '0')}`;
        };
        
        document.getElementById('whiteTimer').textContent = formatTime(this.whiteTime);
        document.getElementById('blackTimer').textContent = formatTime(this.blackTime);
    }

    // Показать выбор стороны
    showSideSelection() {
        this.showModal('Выберите сторону', [
            { text: 'Белые', callback: () => this.startGame('white') },
            { text: 'Черные', callback: () => this.startGame('black') }
        ]);
    }

    // Начать игру
    startGame(side) {
        this.playerSide = side;
        this.currentPlayer = 'white';
        this.gameStarted = true;
        this.isPaused = false;
        this.whiteTime = INITIAL_TIME;
        this.blackTime = INITIAL_TIME;
        this.initBoard();
        this.renderBoard();
        this.updateStatus();
        this.updateTimerDisplay();
        this.startTimer();
        this.hideModal();
        
        // Если игрок выбрал черных, бот ходит первым
        if (this.playerSide === 'black') {
            setTimeout(() => this.botMove(), 500);
        }
    }

    // Новая игра
    newGame() {
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.showSideSelection();
    }

    // Пауза
    togglePause() {
        if (!this.gameStarted) return;
        this.isPaused = !this.isPaused;
        this.updateStatus();
    }

    // Конец игры
    endGame(message) {
        this.gameStarted = false;
        if (this.timerInterval) clearInterval(this.timerInterval);
        
        this.showModal(message, [
            { text: 'Новая игра', callback: () => this.newGame() }
        ]);
    }

    // Показать модальное окно
    showModal(title, buttons) {
        const modal = document.getElementById('modal');
        const modalTitle = document.getElementById('modalTitle');
        const modalButtons = document.getElementById('modalButtons');
        
        modalTitle.textContent = title;
        modalButtons.innerHTML = '';
        
        buttons.forEach(btn => {
            const button = document.createElement('button');
            button.textContent = btn.text;
            button.className = 'btn-primary';
            button.onclick = btn.callback;
            modalButtons.appendChild(button);
        });
        
        modal.classList.add('active');
    }

    // Скрыть модальное окно
    hideModal() {
        document.getElementById('modal').classList.remove('active');
    }
}

// Инициализация игры
const game = new CheckersGame();