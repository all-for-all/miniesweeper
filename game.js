// 扫雷游戏 - 核心逻辑
class MinesweeperGame {
    constructor() {
        // 难度配置
        this.difficulties = {
            easy: { rows: 9, cols: 9, mines: 10 },
            medium: { rows: 16, cols: 16, mines: 40 },
            hard: { rows: 16, cols: 30, mines: 99 },
            custom: { rows: 10, cols: 10, mines: 15 }
        };

        // 游戏状态
        this.state = {
            board: [],
            rows: 9,
            cols: 9,
            mines: 10,
            flagsPlaced: 0,
            revealed: 0,
            timeElapsed: 0,
            status: 'ready', // ready, playing, won, lost
            firstClick: true,
            difficulty: 'easy',
            timerInterval: null
        };

        // DOM 元素
        this.elements = {
            board: document.getElementById('board'),
            mineCount: document.getElementById('mineCount'),
            timer: document.getElementById('timer'),
            faceEmoji: document.getElementById('faceEmoji'),
            restartBtn: document.getElementById('restartBtn'),
            themeToggle: document.getElementById('themeToggle'),
            customPanel: document.getElementById('customPanel'),
            modal: document.getElementById('modal'),
            modalIcon: document.getElementById('modalIcon'),
            modalTitle: document.getElementById('modalTitle'),
            modalMessage: document.getElementById('modalMessage'),
            modalStats: document.getElementById('modalStats'),
            modalBtn: document.getElementById('modalBtn'),
            leaderboardToggle: document.getElementById('leaderboardToggle'),
            leaderboard: document.getElementById('leaderboard'),
            leaderboardContent: document.getElementById('leaderboardContent')
        };

        this.init();
    }

    init() {
        this.bindEvents();
        this.initTheme();
        this.loadLeaderboard();
        this.newGame('easy');
    }

    bindEvents() {
        // 难度选择
        document.querySelectorAll('.difficulty-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const difficulty = btn.dataset.difficulty;
                document.querySelectorAll('.difficulty-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                if (difficulty === 'custom') {
                    this.elements.customPanel.classList.add('show');
                } else {
                    this.elements.customPanel.classList.remove('show');
                }

                this.newGame(difficulty);
            });
        });

        // 自定义设置
        ['customRows', 'customCols', 'customMines'].forEach(id => {
            const input = document.getElementById(id);
            input.addEventListener('change', () => {
                this.updateCustomDifficulty();
                this.newGame('custom');
            });
        });

        // 重新开始
        this.elements.restartBtn.addEventListener('click', () => {
            this.newGame(this.state.difficulty);
        });

        // 主题切换
        this.elements.themeToggle.addEventListener('click', () => this.toggleTheme());

        // 弹窗按钮
        this.elements.modalBtn.addEventListener('click', () => {
            this.hideModal();
            this.newGame(this.state.difficulty);
        });

        // 排行榜
        this.elements.leaderboardToggle.addEventListener('click', () => {
            this.elements.leaderboardToggle.classList.toggle('active');
            this.elements.leaderboard.classList.toggle('show');
        });

        // 排行榜标签
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.renderLeaderboard(btn.dataset.tab);
            });
        });

        // 禁用右键菜单
        this.elements.board.addEventListener('contextmenu', e => e.preventDefault());
    }

    initTheme() {
        const savedTheme = localStorage.getItem('minesweeper-theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
    }

    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('minesweeper-theme', newTheme);
    }

    updateCustomDifficulty() {
        const rows = Math.max(5, Math.min(30, parseInt(document.getElementById('customRows').value) || 10));
        const cols = Math.max(5, Math.min(50, parseInt(document.getElementById('customCols').value) || 10));
        const maxMines = Math.floor(rows * cols * 0.8);
        const mines = Math.max(1, Math.min(maxMines, parseInt(document.getElementById('customMines').value) || 15));

        this.difficulties.custom = { rows, cols, mines };
    }

    newGame(difficulty) {
        this.stopTimer();

        const config = this.difficulties[difficulty];
        this.state = {
            board: [],
            rows: config.rows,
            cols: config.cols,
            mines: config.mines,
            flagsPlaced: 0,
            revealed: 0,
            timeElapsed: 0,
            status: 'ready',
            firstClick: true,
            difficulty: difficulty,
            timerInterval: null
        };

        // 更新显示
        this.elements.mineCount.textContent = this.state.mines;
        this.elements.timer.textContent = '000';
        this.elements.faceEmoji.textContent = '😊';

        // 创建空白棋盘
        this.createEmptyBoard();
        this.renderBoard();
    }

    createEmptyBoard() {
        this.state.board = [];
        for (let r = 0; r < this.state.rows; r++) {
            const row = [];
            for (let c = 0; c < this.state.cols; c++) {
                row.push({
                    isMine: false,
                    isRevealed: false,
                    isFlagged: false,
                    adjacentMines: 0
                });
            }
            this.state.board.push(row);
        }
    }

    placeMines(excludeRow, excludeCol) {
        let placed = 0;
        const rows = this.state.rows;
        const cols = this.state.cols;
        const mines = this.state.mines;

        while (placed < mines) {
            const r = Math.floor(Math.random() * rows);
            const c = Math.floor(Math.random() * cols);

            // 避开首次点击位置及其周围
            const isExcluded = Math.abs(r - excludeRow) <= 1 && Math.abs(c - excludeCol) <= 1;

            if (!this.state.board[r][c].isMine && !isExcluded) {
                this.state.board[r][c].isMine = true;
                placed++;
            }
        }

        this.calculateAdjacentMines();
    }

    calculateAdjacentMines() {
        const directions = [
            [-1, -1], [-1, 0], [-1, 1],
            [0, -1],           [0, 1],
            [1, -1],  [1, 0],  [1, 1]
        ];

        for (let r = 0; r < this.state.rows; r++) {
            for (let c = 0; c < this.state.cols; c++) {
                if (this.state.board[r][c].isMine) continue;

                let count = 0;
                for (const [dr, dc] of directions) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < this.state.rows && nc >= 0 && nc < this.state.cols) {
                        if (this.state.board[nr][nc].isMine) count++;
                    }
                }
                this.state.board[r][c].adjacentMines = count;
            }
        }
    }

    renderBoard() {
        const board = this.elements.board;
        board.innerHTML = '';
        board.style.gridTemplateColumns = `repeat(${this.state.cols}, 32px)`;

        for (let r = 0; r < this.state.rows; r++) {
            for (let c = 0; c < this.state.cols; c++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.dataset.row = r;
                cell.dataset.col = c;

                // 左键点击
                cell.addEventListener('click', () => this.handleCellClick(r, c));

                // 右键点击
                cell.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    this.handleRightClick(r, c);
                });

                // 中键按下效果
                cell.addEventListener('mousedown', (e) => {
                    if (e.button === 0 && this.state.status === 'playing') {
                        this.elements.faceEmoji.textContent = '😮';
                    }
                });

                cell.addEventListener('mouseup', () => {
                    if (this.state.status === 'playing') {
                        this.elements.faceEmoji.textContent = '😊';
                    }
                });

                board.appendChild(cell);
            }
        }
    }

    getCellElement(row, col) {
        return this.elements.board.querySelector(`[data-row="${row}"][data-col="${col}"]`);
    }

    handleCellClick(row, col) {
        if (this.state.status === 'won' || this.state.status === 'lost') return;

        const cell = this.state.board[row][col];
        if (cell.isRevealed || cell.isFlagged) return;

        // 首次点击
        if (this.state.firstClick) {
            this.state.firstClick = false;
            this.state.status = 'playing';
            this.placeMines(row, col);
            this.startTimer();
        }

        this.revealCell(row, col);
        this.checkWin();
    }

    handleRightClick(row, col) {
        if (this.state.status !== 'playing' && this.state.status !== 'ready') return;

        const cell = this.state.board[row][col];
        if (cell.isRevealed) return;

        cell.isFlagged = !cell.isFlagged;
        this.state.flagsPlaced += cell.isFlagged ? 1 : -1;

        // 更新显示
        this.elements.mineCount.textContent = this.state.mines - this.state.flagsPlaced;

        const cellEl = this.getCellElement(row, col);
        cellEl.classList.toggle('flagged', cell.isFlagged);
        cellEl.classList.add('flagging');
        setTimeout(() => cellEl.classList.remove('flagging'), 300);

        if (cell.isFlagged) {
            cellEl.textContent = '🚩';
        } else {
            cellEl.textContent = '';
        }
    }

    revealCell(row, col) {
        const cell = this.state.board[row][col];
        if (cell.isRevealed || cell.isFlagged) return;

        cell.isRevealed = true;
        this.state.revealed++;

        const cellEl = this.getCellElement(row, col);
        cellEl.classList.add('revealed', 'revealing');
        setTimeout(() => cellEl.classList.remove('revealing'), 200);

        if (cell.isMine) {
            this.gameOver(false, row, col);
            return;
        }

        if (cell.adjacentMines > 0) {
            cellEl.textContent = cell.adjacentMines;
            cellEl.classList.add(`num-${cell.adjacentMines}`);
        } else {
            // 递归展开空白区域
            this.floodFill(row, col);
        }
    }

    floodFill(row, col) {
        const directions = [
            [-1, -1], [-1, 0], [-1, 1],
            [0, -1],           [0, 1],
            [1, -1],  [1, 0],  [1, 1]
        ];

        for (const [dr, dc] of directions) {
            const nr = row + dr;
            const nc = col + dc;

            if (nr >= 0 && nr < this.state.rows && nc >= 0 && nc < this.state.cols) {
                const neighbor = this.state.board[nr][nc];
                if (!neighbor.isRevealed && !neighbor.isFlagged && !neighbor.isMine) {
                    setTimeout(() => this.revealCell(nr, nc), 20);
                }
            }
        }
    }

    startTimer() {
        this.state.timerInterval = setInterval(() => {
            this.state.timeElapsed++;
            if (this.state.timeElapsed > 999) this.state.timeElapsed = 999;
            this.elements.timer.textContent = String(this.state.timeElapsed).padStart(3, '0');
        }, 1000);
    }

    stopTimer() {
        if (this.state.timerInterval) {
            clearInterval(this.state.timerInterval);
            this.state.timerInterval = null;
        }
    }

    checkWin() {
        const totalCells = this.state.rows * this.state.cols;
        const nonMineCells = totalCells - this.state.mines;

        if (this.state.revealed === nonMineCells) {
            this.gameOver(true);
        }
    }

    gameOver(isWin, explodedRow = -1, explodedCol = -1) {
        this.stopTimer();
        this.state.status = isWin ? 'won' : 'lost';

        if (isWin) {
            this.elements.faceEmoji.textContent = '😎';
            this.saveScore();
        } else {
            this.elements.faceEmoji.textContent = '😵';
            this.revealAllMines(explodedRow, explodedCol);
        }

        // 显示结果弹窗
        setTimeout(() => this.showResultModal(isWin), 500);
    }

    revealAllMines(explodedRow, explodedCol) {
        for (let r = 0; r < this.state.rows; r++) {
            for (let c = 0; c < this.state.cols; c++) {
                const cell = this.state.board[r][c];
                const cellEl = this.getCellElement(r, c);

                if (cell.isMine) {
                    if (r === explodedRow && c === explodedCol) {
                        cellEl.classList.add('mine-exploded');
                        cellEl.textContent = '💥';
                    } else {
                        cellEl.textContent = '💣';
                        cellEl.classList.add('revealed');
                    }
                } else if (cell.isFlagged) {
                    // 错误标记
                    cellEl.classList.add('mine-wrong');
                    cellEl.textContent = '❌';
                }
            }
        }
    }

    showResultModal(isWin) {
        const modal = this.elements.modal;

        if (isWin) {
            this.elements.modalIcon.textContent = '🎉';
            this.elements.modalTitle.textContent = '恭喜胜利！';
            this.elements.modalMessage.textContent = `用时：${this.formatTime(this.state.timeElapsed)}`;

            // 显示统计
            const stats = this.getGameStats();
            this.elements.modalStats.innerHTML = `
                <p>🎮 游戏次数：${stats.totalGames}</p>
                <p>🏆 胜率：${stats.winRate}%</p>
            `;
        } else {
            this.elements.modalIcon.textContent = '💥';
            this.elements.modalTitle.textContent = '游戏结束';
            this.elements.modalMessage.textContent = '很遗憾，踩到地雷了！';
            this.elements.modalStats.innerHTML = '';
        }

        modal.classList.add('show');
    }

    hideModal() {
        this.elements.modal.classList.remove('show');
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }

    // 排行榜功能
    saveScore() {
        if (this.state.difficulty === 'custom') return;

        const leaderboard = this.getLeaderboard();
        const difficulty = this.state.difficulty;

        if (!leaderboard[difficulty]) {
            leaderboard[difficulty] = [];
        }

        leaderboard[difficulty].push({
            time: this.state.timeElapsed,
            date: new Date().toLocaleDateString('zh-CN')
        });

        // 排序并保留前10名
        leaderboard[difficulty].sort((a, b) => a.time - b.time);
        leaderboard[difficulty] = leaderboard[difficulty].slice(0, 10);

        localStorage.setItem('minesweeper-leaderboard', JSON.stringify(leaderboard));

        // 更新统计
        this.updateGameStats(true);

        this.loadLeaderboard();
    }

    getLeaderboard() {
        return JSON.parse(localStorage.getItem('minesweeper-leaderboard')) || {
            easy: [],
            medium: [],
            hard: []
        };
    }

    loadLeaderboard() {
        const activeTab = document.querySelector('.tab-btn.active');
        this.renderLeaderboard(activeTab ? activeTab.dataset.tab : 'easy');
    }

    renderLeaderboard(difficulty) {
        const leaderboard = this.getLeaderboard();
        const records = leaderboard[difficulty] || [];

        if (records.length === 0) {
            this.elements.leaderboardContent.innerHTML = '<div class="no-records">暂无记录</div>';
            return;
        }

        this.elements.leaderboardContent.innerHTML = records.map((record, index) => `
            <div class="leaderboard-item">
                <span class="rank">#${index + 1}</span>
                <span class="time">${this.formatTime(record.time)}</span>
                <span class="date">${record.date}</span>
            </div>
        `).join('');
    }

    updateGameStats(isWin) {
        const stats = JSON.parse(localStorage.getItem('minesweeper-stats')) || {
            totalGames: 0,
            wins: 0
        };

        stats.totalGames++;
        if (isWin) stats.wins++;

        localStorage.setItem('minesweeper-stats', JSON.stringify(stats));
    }

    getGameStats() {
        const stats = JSON.parse(localStorage.getItem('minesweeper-stats')) || {
            totalGames: 0,
            wins: 0
        };

        return {
            totalGames: stats.totalGames,
            winRate: stats.totalGames > 0 ? Math.round((stats.wins / stats.totalGames) * 100) : 0
        };
    }
}

// 启动游戏
document.addEventListener('DOMContentLoaded', () => {
    new MinesweeperGame();
});