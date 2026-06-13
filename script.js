document.addEventListener('DOMContentLoaded', () => {
    // --- State Variables ---
    let quizData = null;
    let currentGender = null;
    let currentQuestionIndex = 0;
    let scores = {};
    let answerHistory = []; // to handle 'previous' button

    // --- DOM Elements ---
    const screens = {
        loading: document.getElementById('screen-loading'),
        home: document.getElementById('screen-home'),
        gender: document.getElementById('screen-gender'),
        quiz: document.getElementById('screen-quiz'),
        result: document.getElementById('screen-result')
    };

    const bgMusic = document.getElementById('bg-music');
    const btnMusicToggle = document.getElementById('music-toggle');
    const musicStatusText = btnMusicToggle.querySelector('.music-status');
    const soundWave = document.getElementById('sound-wave');
    
    // Quiz Elements
    const questionText = document.getElementById('question-text');
    const optionsContainer = document.getElementById('options-container');
    const signalText = document.getElementById('signal-text');
    const progressBar = document.getElementById('progress-bar');
    const progressText = document.getElementById('progress-text');
    const btnPrev = document.getElementById('btn-prev');

    // Result Elements
    const characterImg = document.getElementById('character-img');
    const matchPercentage = document.getElementById('match-percentage');
    const characterNameText = document.getElementById('character-name-text');
    const characterDesc = document.getElementById('character-desc');
    const rankingList = document.getElementById('ranking-list');
    const resultBlurBg = document.getElementById('result-blur-bg');
    const btnCopyResult = document.getElementById('btn-copy-result');

    // --- Audio Logic ---
    let isMusicPlaying = false;
    let userHasInteracted = false;

    const playMusic = () => {
        bgMusic.play().then(() => {
            isMusicPlaying = true;
            musicStatusText.textContent = "ON AIR｜音樂開啟";
            soundWave.classList.add('playing');
        }).catch(err => {
            console.log("Autoplay prevented by browser:", err);
            isMusicPlaying = false;
            musicStatusText.textContent = "MUTE｜音樂關閉";
            soundWave.classList.remove('playing');
        });
    };

    const toggleMusic = () => {
        if (isMusicPlaying) {
            bgMusic.pause();
            isMusicPlaying = false;
            musicStatusText.textContent = "MUTE｜音樂關閉";
            soundWave.classList.remove('playing');
        } else {
            playMusic();
        }
    };

    btnMusicToggle.addEventListener('click', toggleMusic);

    // Global interaction listener for autoplay policy
    document.body.addEventListener('click', () => {
        if (!userHasInteracted) {
            userHasInteracted = true;
            if (!isMusicPlaying) playMusic();
        }
    }, { once: true });


    // --- Navigation Helpers ---
    const showScreen = (screenName) => {
        Object.values(screens).forEach(s => {
            s.classList.remove('active');
            s.classList.add('hidden');
        });
        screens[screenName].classList.remove('hidden');
        // Force reflow for animation
        void screens[screenName].offsetWidth;
        screens[screenName].classList.add('active');
    };

    // --- Initialization ---
    const initApp = async () => {
        try {
            // Fake loading delay for immersion
            await new Promise(resolve => setTimeout(resolve, 2000));
            
            const response = await fetch('quiz.json');
            quizData = await response.json();
            
            showScreen('home');
        } catch (error) {
            console.error("Failed to load quiz data:", error);
            screens.loading.innerHTML = "<p>訊號中斷，請重新整理頁面。</p>";
        }
    };

    initApp();

    // --- Home Screen ---
    document.getElementById('btn-start').addEventListener('click', () => {
        showScreen('gender');
    });

    // --- Gender Screen ---
    document.querySelectorAll('.btn-gender').forEach(btn => {
        btn.addEventListener('click', (e) => {
            currentGender = e.target.closest('.btn-gender').dataset.gender;
            initQuiz();
        });
    });

    // --- Quiz Logic ---
    const initQuiz = () => {
        currentQuestionIndex = 0;
        scores = {};
        answerHistory = [];
        
        // Initialize scores for relevant roles to 0
        const relevantRoles = quizData.roles.filter(r => r.gender === currentGender);
        relevantRoles.forEach(role => {
            scores[role.id] = 0;
        });

        renderQuestion();
        showScreen('quiz');
    };

    const renderQuestion = () => {
        const questions = quizData.questions[currentGender];
        const question = questions[currentQuestionIndex];
        
        signalText.textContent = `SIGNAL 0${currentQuestionIndex + 1}`;
        progressText.textContent = `${currentQuestionIndex + 1} / ${questions.length}`;
        progressBar.style.width = `${((currentQuestionIndex + 1) / questions.length) * 100}%`;
        
        questionText.textContent = question.question;
        optionsContainer.innerHTML = '';

        question.options.forEach((opt, index) => {
            const btn = document.createElement('button');
            btn.className = 'btn-option';
            btn.textContent = opt.text;
            btn.addEventListener('click', () => handleOptionSelect(opt.score));
            optionsContainer.appendChild(btn);
        });

        btnPrev.style.display = currentQuestionIndex > 0 ? 'block' : 'none';
    };

    const handleOptionSelect = (scoreChanges) => {
        // Save current state to history
        answerHistory.push({ ...scores });

        // Apply score changes
        for (const roleId in scoreChanges) {
            if (scores[roleId] !== undefined) {
                scores[roleId] += scoreChanges[roleId];
            }
        }

        const questions = quizData.questions[currentGender];
        if (currentQuestionIndex < questions.length - 1) {
            currentQuestionIndex++;
            renderQuestion();
        } else {
            calculateResult();
        }
    };

    btnPrev.addEventListener('click', () => {
        if (currentQuestionIndex > 0) {
            // Restore previous scores
            scores = answerHistory.pop();
            currentQuestionIndex--;
            renderQuestion();
        }
    });

    // --- Result Logic ---
    const calculateResult = () => {
        showScreen('loading'); // Show loading briefly for "calculating" vibe
        
        setTimeout(() => {
            const relevantRoles = quizData.roles.filter(r => r.gender === currentGender);
            
            let displayScores = {};
            let totalScore = 0;
            let maxRawScore = -Infinity;

            // Calculate total positive score
            relevantRoles.forEach(r => {
                if (scores[r.id] > maxRawScore) {
                    maxRawScore = scores[r.id];
                }
                displayScores[r.id] = Math.max(0, scores[r.id]); // Floor at 0
                totalScore += displayScores[r.id];
            });

            let resultsList;

            // Prevent div by zero (防呆處理：如果所有候選角色分數都小於等於 0)
            if (totalScore === 0) {
                // 防呆處理：最高原始分數者為最匹配角色，匹配度顯示為 100%，其他角色顯示為 0%
                resultsList = relevantRoles.map(r => {
                    // Check if this role is one of the max raw score ones
                    const percent = (scores[r.id] === maxRawScore) ? 100 : 0;
                    return {
                        ...r,
                        rawScore: scores[r.id],
                        percent: percent
                    };
                });
                
                // If there are multiple roles with the same maxRawScore, divide 100% among them
                const topCount = resultsList.filter(r => r.percent === 100).length;
                if (topCount > 1) {
                    resultsList.forEach(r => {
                        if (r.percent === 100) {
                            r.percent = Math.round(100 / topCount);
                        }
                    });
                }
            } else {
                // Calculate percentages normally
                resultsList = relevantRoles.map(r => {
                    const percent = Math.round((displayScores[r.id] / totalScore) * 100);
                    return {
                        ...r,
                        rawScore: scores[r.id],
                        percent: percent
                    };
                });
            }

            // Sort by rawScore descending
            resultsList.sort((a, b) => b.rawScore - a.rawScore);

            // Handle tie at top
            let isTie = false;
            if (resultsList.length > 1 && resultsList[0].rawScore === resultsList[1].rawScore) {
                isTie = true;
            }

            // Ensure percentages sum up to 100 exactly (fix rounding errors)
            let sumPercent = resultsList.reduce((acc, curr) => acc + curr.percent, 0);
            if (sumPercent !== 100) {
                resultsList[0].percent += (100 - sumPercent);
            }

            renderResult(resultsList, isTie);
            showScreen('result');
        }, 1500);
    };

    const renderResult = (resultsList, isTie) => {
        const topMatch = resultsList[0];

        characterImg.src = topMatch.coverImage;
        resultBlurBg.style.backgroundImage = `url('${topMatch.coverImage}')`;
        matchPercentage.textContent = topMatch.percent;
        characterNameText.textContent = topMatch.roleName;
        characterDesc.innerText = topMatch.resultText;

        // Save top match details for copy button
        btnCopyResult.dataset.roleName = topMatch.roleName;
        btnCopyResult.dataset.percent = topMatch.percent;

        rankingList.innerHTML = '';
        
        // Render other roles in ranking
        for (let i = 1; i < resultsList.length; i++) {
            const role = resultsList[i];
            const isTiedWithTop = isTie && role.rawScore === topMatch.rawScore;
            
            const item = document.createElement('div');
            item.className = 'rank-item';
            
            item.innerHTML = `
                <div class="rank-name">${role.roleName} ${isTiedWithTop ? '<span class="tie-badge">雙頻率共振</span>' : ''}</div>
                <div class="rank-bar-bg">
                    <div class="rank-bar-fill" style="width: ${role.percent}%"></div>
                </div>
                <div class="rank-score">${role.percent}%</div>
            `;
            rankingList.appendChild(item);
        }
    };

    document.getElementById('btn-restart').addEventListener('click', () => {
        showScreen('home');
    });

    btnCopyResult.addEventListener('click', async () => {
        const roleName = btnCopyResult.dataset.roleName;
        const percent = btnCopyResult.dataset.percent;
        const copyText = `我在聚散電台測到了《朝露辭》的「${roleName}」\n匹配度：${percent}%\n\n我的情緒頻率已接入《朝露辭》。\n你的頻率會接收到誰？\n\n好劇好散推理館｜The Truth Frequency\n—— 今夜，真相屬於你。 ——`;
        
        try {
            if (navigator.clipboard) {
                await navigator.clipboard.writeText(copyText);
            } else {
                const textarea = document.createElement("textarea");
                textarea.value = copyText;
                textarea.style.position = "fixed";
                textarea.style.left = "-9999px";
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand("copy");
                textarea.remove();
            }
            btnCopyResult.textContent = "已複製";
            setTimeout(() => {
                btnCopyResult.textContent = "一鍵複製文字結果";
            }, 1500);
        } catch (err) {
            console.error('Failed to copy', err);
        }
    });
});
