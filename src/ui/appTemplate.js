export const APP_TEMPLATE = `
  <div class="app-shell">
    <div class="ambient ambient-one"></div>
    <div class="ambient ambient-two"></div>

    <header class="topbar">
      <button class="brand" id="brand-home" type="button" aria-label="Return to main menu" title="Main menu">
        <span class="brand-mark" aria-hidden="true">K<span>.</span></span>
      </button>
      <div class="theme-control">
        <button class="theme-trigger" id="theme-trigger" type="button" aria-label="Choose theme" title="Choose theme">
          <span class="theme-trigger-icon">◐</span>
        </button>
        <div class="theme-popover" id="theme-popover" hidden>
          <p class="theme-popover-title">THEME</p>

          <button class="theme-choice" data-theme="retro-arcade" type="button">
            Retro Arcade <span>✓</span>
          </button>

          <button class="theme-choice" data-theme="chrome-static" type="button">
            Chrome Static <span>✓</span>
          </button>
          <button class="theme-choice" data-theme="strawberry-panic" type="button">Strawberry Panic <span>✓</span></button>
          <button class="theme-choice" data-theme="grape-soda" type="button">Grape Soda <span>✓</span></button>
          <button class="theme-choice" data-theme="miami-vice" type="button">Miami Vice <span>✓</span></button>
          <button class="theme-choice" data-theme="arctic-rush" type="button">Arctic Rush <span>✓</span></button>
          <button class="theme-choice" data-theme="cyber-blood" type="button">Cyber Blood <span>✓</span></button>
          <button class="theme-choice" data-theme="deep-ocean" type="button">Deep Ocean <span>✓</span></button>
        </div>
    </header>

    <main>
      <section class="home-screen" id="home-screen">
        <div class="intro-mark" id="intro-mark" aria-hidden="true">
          <span class="intro-key" id="intro-key">Key</span><span class="intro-dot" id="intro-dot"><span>d</span><span>o</span><span>t</span></span><span class="intro-final-dot" id="intro-final-dot"></span>
        </div>

        <div class="mode-content" id="mode-content">
          <p class="mode-prompt">Pick a mode and get straight into it.</p>

          <div class="mode-grid">
            <button class="mode-card mode-practice" id="practice-choice" type="button">
              <span class="mode-card-glow"></span>
              <span class="mode-icon" aria-hidden="true">⌨</span>
              <span class="mode-name">Practice</span>
              <span class="mode-arrow" aria-hidden="true">↗</span>
            </button>

            <button class="mode-card mode-room" id="room-choice" type="button">
              <span class="mode-card-glow"></span>
              <span class="mode-icon" aria-hidden="true">✳</span>
              <span class="mode-name">Play with Friends!</span>
              <span class="mode-arrow" aria-hidden="true">↗</span>
            </button>
          </div>
        </div>
      </section>

      <section class="practice-screen" id="practice-screen" hidden>
        <div class="practice-heading">
          <button class="back-button" id="back-home" type="button"><span>←</span> Back</button>
          <div class="practice-heading-spacer" aria-hidden="true"></div>
        </div>

        <div class="practice-workspace">
          <div class="dashboard">
            <div class="dashboard-stat timer-stat">
              <span class="dashboard-label">TIME</span>
              <strong id="time-value">30</strong>
            </div>
            <div class="dashboard-stat">
              <span class="dashboard-label">WPM</span>
              <strong id="wpm-value">0</strong>
            </div>
            <div class="dashboard-stat">
              <span class="dashboard-label">ACCURACY</span>
              <strong id="accuracy-value">100<span>%</span></strong>
            </div>
            <div class="dashboard-stat">
              <span class="dashboard-label">CHARACTERS</span>
              <strong id="characters-value">0<span> / 0</span></strong>
            </div>
          </div>

          <div class="typing-panel" id="typing-panel">
            <span class="test-state" id="test-state" hidden>READY</span>
            <div class="typing-area" id="typing-area">
              <div class="typing-text" id="typing-text"></div>
              <button class="typing-start-overlay" id="typing-start-overlay" type="button">
                Click here to start typing
              </button>
            </div>
            <textarea
              class="typing-input"
              id="typing-input"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              aria-label="Typing test input"
            ></textarea>

          </div>

          <div class="practice-controls">
            <div class="duration-control">
              <span class="control-label">DURATION</span>
              <div class="duration-options" role="group" aria-label="Test duration">
                <button class="duration-option" data-duration="15" type="button">15s</button>
                <button class="duration-option active" data-duration="30" type="button">30s</button>
                <button class="duration-option" data-duration="60" type="button">60s</button>
                <button class="duration-option" data-duration="120" type="button">120s</button>
              </div>
            </div>
            <div class="practice-action-group">
              <button class="restart-button" id="restart-button" type="button"><span>↻</span> Restart Test</button>
              <button class="restart-button" id="new-test-button" type="button"><span>↗</span> New Test</button>
              <div class="practice-settings">
                <button class="settings-trigger" id="practice-settings-trigger" type="button" aria-label="Practice settings" aria-expanded="false" aria-controls="practice-settings-popover">⋮</button>
                <div class="settings-popover" id="practice-settings-popover" hidden>
                  <label for="paragraph-font-size">TEXT SIZE <strong id="paragraph-font-value">28px</strong></label>
                  <input id="paragraph-font-size" type="range" min="18" max="38" step="1" value="28" aria-label="Paragraph text size">
                  <div class="settings-range-labels"><span>Small</span><span>Large</span></div>
                </div>
              </div>
            </div>
          </div>

        </div>

        <footer class="practice-shortcuts" aria-label="Practice keyboard shortcuts">
          <button class="practice-shortcut" id="footer-new-test" type="button" aria-keyshortcuts="Alt+N">
            <span class="shortcut-action">New test</span>
            <span class="shortcut-keys"><kbd>Alt</kbd><kbd>N</kbd></span>
          </button>
          <button class="practice-shortcut" id="footer-restart-test" type="button" aria-keyshortcuts="Alt+R">
            <span class="shortcut-action">Restart test</span>
            <span class="shortcut-keys"><kbd>Alt</kbd><kbd>R</kbd></span>
          </button>
        </footer>
      </section>
    </main>

          <section class="multiplayer-screen" id="multiplayer-screen" hidden>
          <div class="practice-heading">
            <button class="back-button" id="multiplayer-back-home" type="button">
              <span>←</span> Back
            </button>

            <div>
              <p class="eyebrow">MULTIPLAYER MODE</p>
              <h1>Play with friends<span>.</span></h1>
            </div>

            <div class="heading-spacer"></div>
          </div>

          <div class="mode-grid">
            <button class="mode-card" id="create-room-choice" type="button">
              <span class="mode-icon">＋</span>
              <span class="mode-name">Create Room</span>
              <span class="mode-description">Start a room and invite your friends.</span>
            </button>

            <button class="mode-card" id="join-room-choice" type="button">
              <span class="mode-icon">↗</span>
              <span class="mode-name">Join Room</span>
              <span class="mode-description">Enter a room code and join the race.</span>
            </button>
          </div>
        </section>
        <section class="room-setup-screen" id="room-lobby-screen" hidden>
  <div class="practice-heading">
    <button class="back-button" id="lobby-back" type="button">
      <span>←</span> Leave Room
    </button>

    <div>
      <p class="eyebrow">MULTIPLAYER MODE</p>
      <h1>Room lobby<span>.</span></h1>
    </div>

    <div class="heading-spacer"></div>
  </div>

  <div class="room-lobby-layout">
    <div class="room-setup-panel lobby-controls-panel">
      <div class="lobby-code-section">
        <label>ROOM CODE</label>
        <div class="lobby-code-display">
          <span id="lobby-room-code">------</span>
          <button id="copy-room-code" type="button" title="Copy room code">Copy</button>
        </div>
      </div>

      <div class="lobby-host-options">
        <span class="eyebrow">ROOM OPTIONS</span>
        <div class="lobby-duration-field" id="lobby-duration-field" hidden>
          <label>TEST DURATION</label>
          <div class="room-duration-options" id="lobby-duration-options">
            <button type="button" data-lobby-duration="15">15s</button>
            <button type="button" data-lobby-duration="30">30s</button>
            <button type="button" data-lobby-duration="60">60s</button>
            <button type="button" data-lobby-duration="120">120s</button>
          </div>
        </div>
        <div class="lobby-status" id="lobby-status" aria-live="polite"></div>

        <button class="create-room-button" id="lobby-ready-button" type="button">
          I'm Ready <span>↗</span>
        </button>

        <button class="create-room-button" id="lobby-start-button" type="button" hidden disabled>
          Start Game <span>↗</span>
        </button>
      </div>
    </div>

    <aside class="room-player-preview lobby-player-preview">
      <div class="room-preview-heading">
        <span class="eyebrow">PLAYER LIST</span>
        <span class="room-preview-count" id="lobby-player-count">0 players</span>
      </div>
      <div id="lobby-player-list" class="room-preview-list">
        <p class="room-field-hint">Waiting for players...</p>
      </div>
    </aside>
  </div>
</section>

<div class="keydot-confirm-overlay" id="lobby-exit-modal" hidden>
  <section class="keydot-confirm-modal" role="dialog"
    aria-modal="true" aria-labelledby="lobby-exit-title">
    <p class="eyebrow">KEYDOT · ROOM EXIT</p>
    <h2 id="lobby-exit-title">Leaving the room<span>?</span></h2>
    <p>Are you sure you want to leave this room? You'll no longer be part of it.</p>
    <div class="keydot-confirm-actions">
      <button id="confirm-lobby-exit" type="button">
        Yes, leave room <span>↗</span>
      </button>
      <button id="cancel-lobby-exit" type="button">Stay in room</button>
    </div>
  </section>
</div>
          <section class="room-setup-screen" id="join-room-screen" hidden>
  <div class="practice-heading">
    <button class="back-button" id="join-room-back" type="button">
      <span>←</span> Back
    </button>

    <div>
      <p class="eyebrow">MULTIPLAYER MODE</p>
      <h1>Join a room<span>.</span></h1>
    </div>

    <div class="heading-spacer"></div>
  </div>

  <div class="room-setup-layout">
    <div class="room-setup-panel room-setup-controls">
    <div class="room-setup-field">
      <label for="join-player-name">YOUR DISPLAY NAME</label>
      <div class="name-input-row">
        <input
          id="join-player-name"
          type="text"
          maxlength="20"
          placeholder="Enter your name"
          autocomplete="off"
        />
        <button id="join-random-name" type="button" title="Generate random name">↻</button>
      </div>
      <p class="room-field-hint">This is how other players will see you.</p>
    </div>

    <div class="room-setup-field">
      <label for="room-code-input">ROOM CODE</label>
      <input
        id="room-code-input"
        type="text"
        maxlength="6"
        placeholder="Enter 6-character code"
        autocomplete="off"
      />
      <p class="room-field-hint">Ask the room host for their code.</p>
    </div>

    <button class="create-room-button" id="join-room-button" type="button">
      Join Room <span>↗</span>
    </button>
    </div>
    <aside class="room-player-preview">
      <div class="room-preview-heading">
        <span class="eyebrow">ROOM MEMBERS</span>
        <span class="room-preview-count" id="join-preview-count">—</span>
      </div>
      <div id="join-room-preview" class="room-preview-list">
        <p class="room-field-hint">Enter a room code to preview its players.</p>
      </div>
      <p class="room-field-hint">Players can join only while the room is in its lobby.</p>
    </aside>
  </div>
</section>

          <section class="room-setup-screen" id="room-setup-screen" hidden>
        <div class="practice-heading">
          <button class="back-button" id="room-back-home" type="button">
            <span>←</span> Back
          </button>
          <div>
            <p class="eyebrow">MULTIPLAYER MODE</p>
            <h1>Create a room<span>.</span></h1>
          </div>
          <div class="heading-spacer"></div>
        </div>

        <div class="room-setup-layout">
        <div class="room-setup-panel room-setup-controls">
          <div class="room-setup-field">
            <label for="player-name">YOUR DISPLAY NAME</label>
            <div class="name-input-row">
              <input
                id="player-name"
                type="text"
                maxlength="20"
                placeholder="Enter your name"
                autocomplete="off"
              />
              <button id="random-name" type="button" title="Generate random name">
                ↻
              </button>
            </div>
            <p class="room-field-hint">This is how other players will see you.</p>
          </div>

          <div class="room-setup-field">
            <label>TEST DURATION</label>
            <div class="room-duration-options">
              <button type="button" data-room-duration="15">15s</button>
              <button type="button" data-room-duration="30" class="active">30s</button>
              <button type="button" data-room-duration="60">60s</button>
              <button type="button" data-room-duration="120">120s</button>
            </div>
          </div>

          <button class="create-room-button" id="continue-room" type="button">
            Continue <span>↗</span>
          </button>
        </div>
        <aside class="room-player-preview">
          <div class="room-preview-heading">
            <span class="eyebrow">PLAYER LIST</span>
            <span class="room-preview-count">01</span>
          </div>
          <div id="create-player-preview" class="room-preview-list">
            <div class="room-preview-player"><span class="room-preview-avatar">Y</span><strong id="create-preview-name">You</strong><span>HOST</span></div>
          </div>
          <p class="room-field-hint">Your friends will appear here after they join your room.</p>
        </aside>
        </div>
      </section>

    <section class="multiplayer-game-screen" id="multiplayer-game-screen" hidden>
    <div class="keydot-confirm-overlay" id="race-exit-modal" hidden>
  <section class="keydot-confirm-modal" role="dialog"
    aria-modal="true" aria-labelledby="race-exit-title">

    <p class="eyebrow">KEYDOT · RACE EXIT</p>

    <h2 id="race-exit-title">Leaving the race<span>?</span></h2>

    <p id="race-exit-message">
      Leave this race and return to the room lobby? The race will continue for the other players.
    </p>

    <div class="keydot-confirm-actions">
      <button id="confirm-race-exit" type="button">
        Leave race <span>↗</span>
      </button>

      <button id="cancel-race-exit" type="button">
        Continue race
      </button>
    </div>
  </section>
</div>
    <div class="keydot-confirm-overlay" id="race-terminated-modal" hidden>
      <section class="keydot-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="race-terminated-title">
        <p class="eyebrow">KEYDOT · RACE UPDATE</p>
        <h2 id="race-terminated-title">Race Terminated<span>.</span></h2>
        <p>The race has been automatically terminated because you are the last remaining player in the lobby.</p>
        <div class="keydot-confirm-actions">
          <button id="terminated-back-to-lobby" type="button">Back to Lobby <span>↗</span></button>
          <button id="terminated-main-menu" type="button">Main Menu</button>
        </div>
      </section>
    </div>
  <div class="practice-heading">
    <button class="back-button" id="race-leave-button" type="button">
      <span>←</span> Leave Race
    </button>

    <div>
      <p class="eyebrow">MULTIPLAYER MODE</p>
      <h1>Typing race<span>.</span></h1>
    </div>

    <div class="heading-spacer"></div>
  </div>

  <div class="race-workspace">
    <span class="test-state" id="race-state" hidden>WAITING</span>
    <div class="practice-controls race-controls">
      <div class="practice-action-group">
        <div class="practice-settings">
          <button class="settings-trigger" id="race-settings-trigger" type="button"
            aria-label="Typing settings" aria-expanded="false"
            aria-controls="race-settings-popover">⋮</button>
          <div class="settings-popover" id="race-settings-popover" hidden>
            <label for="race-font-size">TEXT SIZE <strong id="race-font-value">28px</strong></label>
            <input id="race-font-size" type="range" min="18" max="38" step="1" value="28" aria-label="Typing text size">
            <div class="settings-range-labels"><span>Small</span><span>Large</span></div>
          </div>
        </div>
      </div>
    </div>

    <div class="dashboard">
      <div class="dashboard-stat timer-stat">
        <span class="dashboard-label">TIME LEFT</span>
        <strong id="race-time">30</strong>
      </div>
      <div class="dashboard-stat">
        <span class="dashboard-label">WPM</span>
        <strong id="race-wpm">0</strong>
      </div>
      <div class="dashboard-stat">
        <span class="dashboard-label">ACCURACY</span>
        <strong id="race-accuracy">100<span>%</span></strong>
      </div>
      <div class="dashboard-stat">
        <span class="dashboard-label">CHARACTERS</span>
        <strong id="race-characters">0<span> / 0</span></strong>
      </div>
    </div>

    <div class="typing-panel">
      <div class="typing-area" id="race-typing-area">
        <div class="typing-text" id="race-typing-text"></div>
      </div>
      <textarea class="typing-input" id="race-typing-input"
        autocomplete="off" autocapitalize="off" spellcheck="false"
        aria-label="Multiplayer typing input" disabled></textarea>
    </div>
  </div>

  <div class="race-finish-overlay" id="race-finish-panel" hidden>
    <section class="race-finish-modal results-modal" role="dialog" aria-modal="true" aria-labelledby="race-finish-title">
      <p class="eyebrow">MULTIPLAYER · MATCH COMPLETE</p>
      <h2 id="race-finish-title">The results<span>.</span></h2>
      <div class="race-podium" id="race-podium" aria-label="Top three players"></div>
      <div class="race-leaderboard-wrap">
        <div class="race-leaderboard-heading">
          <span>FINAL STANDINGS</span>
          <span>WPM / ACCURACY</span>
        </div>
        <div class="race-final-standings" id="race-final-standings"></div>
      </div>
      <div class="results-actions race-results-actions">
        <button class="result-restart" id="race-return-home" type="button">Play Again <span>↗</span></button>
        <button class="race-main-menu-button" id="race-main-menu" type="button"><span aria-hidden="true">⌂</span> Main Menu</button>
      </div>
    </section>
  </div>
</section>

    <div class="results-overlay" id="results-overlay" hidden>
      <section class="results-modal" role="dialog" aria-modal="true" aria-labelledby="results-title">
        <button class="results-close" id="results-close" type="button" aria-label="Close results">×</button>
        <p class="eyebrow" id="results-eyebrow">SESSION COMPLETE</p>
        <h2 id="results-title">Your results<span>.</span></h2>
        <p class="results-subtitle" id="results-subtitle">Here's how you did this round.</p>
        <div class="results-primary">
          <div class="results-scoreline">
            <strong id="result-wpm">0</strong>
            <span>WPM</span>
          </div>
        </div>
        <div class="results-stats">
          <div><span>DURATION</span><strong id="result-duration">30s</strong></div>
          <div><span>ACCURACY</span><strong id="result-accuracy">100%</strong></div>
          <div><span>CHARACTERS</span><strong id="result-characters">0</strong></div>
          <div><span>CORRECT</span><strong id="result-correct">0</strong></div>
        </div>
        <div class="results-actions">
          <button class="result-restart" id="result-restart" type="button">New Test <span>↗</span></button>
          <button class="results-share" id="results-share" type="button">Share results ↗</button>
          <button class="results-close-text" id="results-close-text" type="button">Close</button>
        </div>
      </section>
    </div>

    <div class="toast" id="toast" role="status" aria-live="polite"></div>
  </div>
`;
