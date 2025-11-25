// Music Player Class
class MusicPlayer {
    constructor() {
        this.songs = [];
        this.currentSongIndex = 0;
        this.isPlaying = false;
        this.isShuffled = false;
        this.repeatMode = 0; // 0: no repeat, 1: repeat all, 2: repeat one
        this.isMuted = false;
        this.previousVolume = 0.7;
        
        this.initializeElements();
        this.setupEventListeners();
        this.setupFullScreenDragDrop();
        this.loadFromLocalStorage();
        this.updateDisplay();
    }

    initializeElements() {
        // Audio element
        this.audio = document.getElementById('audio');
        
        // Control buttons
        this.playBtn = document.getElementById('play-btn');
        this.prevBtn = document.getElementById('prev-btn');
        this.nextBtn = document.getElementById('next-btn');
        this.shuffleBtn = document.getElementById('shuffle-btn');
        this.repeatBtn = document.getElementById('repeat-btn');
        this.muteBtn = document.getElementById('mute-btn');
        
        // Progress elements
        this.progressBar = document.getElementById('progress-bar');
        this.progress = document.getElementById('progress');
        this.currentTimeEl = document.getElementById('current-time');
        this.durationEl = document.getElementById('duration');
        
        // Volume elements
        this.volumeSlider = document.getElementById('volume-slider');
        this.volumeProgress = document.getElementById('volume-progress');
        this.volumeHandle = document.getElementById('volume-handle');
        
        // Upload elements
        this.uploadArea = document.getElementById('upload-area');
        this.fileInput = document.getElementById('file-input');
        this.clearBtn = document.getElementById('clear-btn');
        
        // Display elements
        this.audioStatus = document.getElementById('audio-status');
        this.songTitle = document.getElementById('song-title');
        this.songArtist = document.getElementById('song-artist');
        this.playlist = document.getElementById('playlist');
        this.playlistCount = document.getElementById('playlist-count');
        this.emptyPlaylist = document.getElementById('empty-playlist');
        this.dragDropOverlay = document.getElementById('drag-drop-overlay');
        
        // Set initial volume
        this.audio.volume = this.previousVolume;
        this.updateVolumeDisplay(this.previousVolume);
    }

    setupEventListeners() {
        // Playback controls
        this.playBtn.addEventListener('click', () => this.togglePlay());
        this.prevBtn.addEventListener('click', () => this.previousSong());
        this.nextBtn.addEventListener('click', () => this.nextSong());
        this.shuffleBtn.addEventListener('click', () => this.toggleShuffle());
        this.repeatBtn.addEventListener('click', () => this.toggleRepeat());
        
        // Progress controls
        this.audio.addEventListener('timeupdate', () => this.updateProgress());
        this.audio.addEventListener('loadedmetadata', () => this.updateDuration());
        this.audio.addEventListener('ended', () => this.handleSongEnd());
        this.audio.addEventListener('error', (e) => this.handleAudioError(e));
        this.progressBar.addEventListener('click', (e) => this.setProgress(e));
        
        // Volume controls
        this.volumeSlider.addEventListener('click', (e) => this.setVolume(e));
        this.muteBtn.addEventListener('click', () => this.toggleMute());
        this.setupVolumeDrag();
        
        // Upload controls
        this.uploadArea.addEventListener('click', () => this.fileInput.click());
        this.fileInput.addEventListener('change', (e) => this.handleFileUpload(e));
        this.clearBtn.addEventListener('click', () => this.clearPlaylist());
        
        // Playlist shuffle
        document.getElementById('shuffle-playlist').addEventListener('click', () => this.shufflePlaylist());
    }

    setupFullScreenDragDrop() {
        // Prevent default drag behaviors for the entire document
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            document.addEventListener(eventName, this.preventDefaults, false);
        });

        // Show overlay when dragging over document
        ['dragenter', 'dragover'].forEach(eventName => {
            document.addEventListener(eventName, (e) => {
                this.showDragDropOverlay();
            }, false);
        });

        // Hide overlay when drag leaves or drops
        ['dragleave', 'drop'].forEach(eventName => {
            document.addEventListener(eventName, (e) => {
                // Only hide if we're leaving the document or dropped files
                if (eventName === 'dragleave' && e.clientX !== 0 && e.clientY !== 0) {
                    return;
                }
                this.hideDragDropOverlay();
            }, false);
        });

        // Handle dropped files anywhere on the document
        document.addEventListener('drop', (e) => {
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.handleDroppedFiles(files);
            }
        }, false);
    }

    preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    showDragDropOverlay() {
        this.dragDropOverlay.classList.add('active');
    }

    hideDragDropOverlay() {
        this.dragDropOverlay.classList.remove('active');
    }

    setupVolumeDrag() {
        let isDragging = false;
        
        this.volumeHandle.addEventListener('mousedown', (e) => {
            isDragging = true;
            e.preventDefault();
        });
        
        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            
            const rect = this.volumeSlider.getBoundingClientRect();
            let x = e.clientX - rect.left;
            x = Math.max(0, Math.min(rect.width, x));
            const volume = x / rect.width;
            
            this.audio.volume = volume;
            this.updateVolumeDisplay(volume);
            
            if (volume > 0 && this.isMuted) {
                this.isMuted = false;
                this.muteBtn.classList.remove('fa-volume-mute');
                this.muteBtn.classList.add('fa-volume-up');
            }
        });
        
        document.addEventListener('mouseup', () => {
            isDragging = false;
        });
    }

    handleFileUpload(event) {
        const files = event.target.files;
        if (files.length === 0) return;
        this.addFilesToPlaylist(files);
    }

    handleDroppedFiles(files) {
        this.addFilesToPlaylist(files);
    }

    addFilesToPlaylist(files) {
        let addedCount = 0;
        
        Array.from(files).forEach(file => {
            if (!file.type.startsWith('audio/')) {
                this.updateAudioStatus(`Skipped ${file.name}: Not an audio file`, 'error');
                return;
            }
            
            const objectURL = URL.createObjectURL(file);
            const newSong = {
                id: Date.now() + Math.random(),
                title: this.formatFileName(file.name),
                artist: "Your Upload",
                cover: this.generateMusicIcon(),
                src: objectURL,
                isUploaded: true
            };
            
            this.songs.push(newSong);
            addedCount++;
        });
        
        this.renderPlaylist();
        this.saveToLocalStorage();
        
        if (addedCount > 0) {
            this.updateAudioStatus(`Added ${addedCount} song${addedCount !== 1 ? 's' : ''} to playlist`, 'success');
            
            // Auto-play first song if playlist was empty
            if (this.songs.length === addedCount && !this.isPlaying) {
                this.currentSongIndex = 0;
                this.loadSong(this.currentSongIndex);
                this.play();
            }
        }
        
        // Reset file input
        this.fileInput.value = '';
    }

    formatFileName(filename) {
        // Remove file extension and clean up the name
        return filename
            .replace(/\.[^/.]+$/, "")
            .replace(/[-_]/g, ' ')
            .replace(/\b\w/g, l => l.toUpperCase());
    }

    generateMusicIcon() {
        // Generate a random gradient for uploaded songs
        const colors = [
            'linear-gradient(135deg, #667eea, #764ba2)',
            'linear-gradient(135deg, #f093fb, #f5576c)',
            'linear-gradient(135deg, #4facfe, #00f2fe)',
            'linear-gradient(135deg, #43e97b, #38f9d7)',
            'linear-gradient(135deg, #fa709a, #fee140)',
            'linear-gradient(135deg, #ff9a9e, #fad0c4)'
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    clearPlaylist() {
        if (this.songs.length === 0) {
            this.updateAudioStatus("Playlist is already empty", 'error');
            return;
        }
        
        // Clear all uploaded songs
        this.songs.forEach(song => {
            if (song.isUploaded) {
                URL.revokeObjectURL(song.src);
            }
        });
        
        this.songs = [];
        this.currentSongIndex = 0;
        this.isPlaying = false;
        
        this.renderPlaylist();
        this.saveToLocalStorage();
        
        // Reset player display
        this.songTitle.textContent = "No Song Selected";
        this.songArtist.textContent = "Upload music to get started";
        this.progress.style.width = '0%';
        this.currentTimeEl.textContent = '0:00';
        this.durationEl.textContent = '0:00';
        
        this.playBtn.classList.remove('fa-pause-circle');
        this.playBtn.classList.add('fa-play-circle');
        document.querySelector('.music-player').classList.remove('playing');
        
        this.audio.src = '';
        
        this.updateAudioStatus("Playlist cleared completely", 'success');
    }

    shufflePlaylist() {
        if (this.songs.length === 0) return;
        
        // Fisher-Yates shuffle algorithm
        for (let i = this.songs.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.songs[i], this.songs[j]] = [this.songs[j], this.songs[i]];
        }
        
        this.currentSongIndex = 0;
        this.renderPlaylist();
        this.loadSong(this.currentSongIndex);
        
        if (this.isPlaying) {
            this.audio.play();
        }
        
        this.updateAudioStatus("Playlist shuffled", 'success');
    }

    loadSong(songIndex) {
        if (this.songs.length === 0) return;
        
        const song = this.songs[songIndex];
        
        // Update player info with animation
        this.animateTextChange(this.songTitle, song.title);
        this.animateTextChange(this.songArtist, song.artist);
        
        this.updateAudioStatus(`Loaded: ${song.title}`, 'success');
        
        // Set audio source
        this.audio.src = song.src;
        
        // Reset progress
        this.progress.style.width = '0%';
        this.currentTimeEl.textContent = '0:00';
        
        // Update active playlist item
        this.updateActivePlaylistItem(songIndex);
        
        // If already playing, play the new song
        if (this.isPlaying) {
            this.audio.play().catch(e => {
                console.log("Auto-play prevented:", e);
                this.updateAudioStatus("Click play to start audio", 'error');
                this.isPlaying = false;
                this.playBtn.classList.remove('fa-pause-circle');
                this.playBtn.classList.add('fa-play-circle');
                document.querySelector('.music-player').classList.remove('playing');
            });
        }
    }

    animateTextChange(element, newText) {
        element.style.animation = 'none';
        setTimeout(() => {
            element.textContent = newText;
            element.style.animation = 'textSlide 0.5s ease';
        }, 10);
    }

    togglePlay() {
        if (this.songs.length === 0) {
            this.updateAudioStatus("No songs in playlist", 'error');
            return;
        }
        
        if (this.isPlaying) {
            this.pause();
        } else {
            this.play();
        }
    }

    play() {
        this.playBtn.classList.remove('fa-play-circle');
        this.playBtn.classList.add('fa-pause-circle');
        document.querySelector('.music-player').classList.add('playing');
        
        this.audio.play().then(() => {
            this.isPlaying = true;
            this.updateAudioStatus(`Now playing: ${this.songs[this.currentSongIndex].title}`, 'success');
        }).catch(e => {
            console.log("Play failed:", e);
            this.updateAudioStatus("Cannot play audio. Please check your volume or try a different browser.", 'error');
            this.playBtn.classList.remove('fa-pause-circle');
            this.playBtn.classList.add('fa-play-circle');
            document.querySelector('.music-player').classList.remove('playing');
        });
    }

    pause() {
        this.playBtn.classList.remove('fa-pause-circle');
        this.playBtn.classList.add('fa-play-circle');
        document.querySelector('.music-player').classList.remove('playing');
        this.audio.pause();
        this.isPlaying = false;
        this.updateAudioStatus("Paused");
    }

    nextSong() {
        if (this.songs.length === 0) return;
        
        if (this.isShuffled) {
            this.currentSongIndex = Math.floor(Math.random() * this.songs.length);
        } else {
            this.currentSongIndex = (this.currentSongIndex + 1) % this.songs.length;
        }
        
        this.loadSong(this.currentSongIndex);
        if (this.isPlaying) this.audio.play();
    }

    previousSong() {
        if (this.songs.length === 0) return;
        
        if (this.isShuffled) {
            this.currentSongIndex = Math.floor(Math.random() * this.songs.length);
        } else {
            this.currentSongIndex = (this.currentSongIndex - 1 + this.songs.length) % this.songs.length;
        }
        
        this.loadSong(this.currentSongIndex);
        if (this.isPlaying) this.audio.play();
    }

    toggleShuffle() {
        this.isShuffled = !this.isShuffled;
        this.shuffleBtn.classList.toggle('active', this.isShuffled);
        this.updateAudioStatus(this.isShuffled ? "Shuffle: ON" : "Shuffle: OFF");
    }

    toggleRepeat() {
        this.repeatMode = (this.repeatMode + 1) % 3;
        
        // Update button appearance
        this.repeatBtn.classList.remove('active');
        if (this.repeatMode === 1) {
            this.repeatBtn.classList.add('active');
            this.repeatBtn.title = "Repeat All";
        } else if (this.repeatMode === 2) {
            this.repeatBtn.classList.add('active');
            this.repeatBtn.style.color = '#ff6b6b';
            this.repeatBtn.title = "Repeat One";
        } else {
            this.repeatBtn.title = "Repeat Off";
        }
        
        // Update status
        const status = this.repeatMode === 0 ? "Repeat: OFF" : 
                      this.repeatMode === 1 ? "Repeat: ALL" : "Repeat: ONE";
        this.updateAudioStatus(status);
    }

    handleSongEnd() {
        if (this.repeatMode === 2) {
            // Repeat one song
            this.audio.currentTime = 0;
            this.audio.play();
        } else if (this.repeatMode === 1 || this.currentSongIndex < this.songs.length - 1) {
            // Repeat all or move to next song
            this.nextSong();
        } else {
            // End of playlist, no repeat
            this.isPlaying = false;
            this.playBtn.classList.remove('fa-pause-circle');
            this.playBtn.classList.add('fa-play-circle');
            document.querySelector('.music-player').classList.remove('playing');
            this.updateAudioStatus("Playback finished");
        }
    }

    updateProgress() {
        const { duration, currentTime } = this.audio;
        
        if (duration) {
            const progressPercent = (currentTime / duration) * 100;
            this.progress.style.width = `${progressPercent}%`;
            this.currentTimeEl.textContent = this.formatTime(currentTime);
        }
    }

    updateDuration() {
        if (this.audio.duration) {
            this.durationEl.textContent = this.formatTime(this.audio.duration);
        }
    }

    setProgress(e) {
        const width = this.progressBar.clientWidth;
        const clickX = e.offsetX;
        const duration = this.audio.duration;
        
        if (duration) {
            this.audio.currentTime = (clickX / width) * duration;
        }
    }

    setVolume(e) {
        const width = this.volumeSlider.clientWidth;
        const clickX = e.offsetX;
        const volume = Math.max(0, Math.min(1, clickX / width));
        
        this.audio.volume = volume;
        this.updateVolumeDisplay(volume);
        
        if (volume > 0 && this.isMuted) {
            this.isMuted = false;
            this.muteBtn.classList.remove('fa-volume-mute');
            this.muteBtn.classList.add('fa-volume-up');
        }
    }

    updateVolumeDisplay(volume) {
        const percent = volume * 100;
        this.volumeProgress.style.width = `${percent}%`;
        this.volumeHandle.style.right = `${100 - percent}%`;
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        
        if (this.isMuted) {
            this.previousVolume = this.audio.volume;
            this.audio.volume = 0;
            this.muteBtn.classList.remove('fa-volume-up');
            this.muteBtn.classList.add('fa-volume-mute');
            this.updateVolumeDisplay(0);
            this.updateAudioStatus("Muted");
        } else {
            this.audio.volume = this.previousVolume;
            this.muteBtn.classList.remove('fa-volume-mute');
            this.muteBtn.classList.add('fa-volume-up');
            this.updateVolumeDisplay(this.previousVolume);
            this.updateAudioStatus(`Volume: ${Math.round(this.previousVolume * 100)}%`);
        }
    }

    renderPlaylist() {
        if (this.songs.length === 0) {
            this.playlist.innerHTML = '';
            this.playlist.appendChild(this.emptyPlaylist);
            this.playlistCount.textContent = '(0 songs)';
            return;
        }
        
        this.emptyPlaylist.remove();
        this.playlist.innerHTML = '';
        
        this.songs.forEach((song, index) => {
            const playlistItem = document.createElement('div');
            playlistItem.className = `playlist-item ${index === this.currentSongIndex ? 'active' : ''}`;
            playlistItem.setAttribute('data-index', index);
            
            // Handle album art display - always use music icon for uploaded songs
            let albumArtHtml = '';
            if (song.isUploaded) {
                albumArtHtml = `
                    <div class="uploaded-album-art" style="background: ${song.cover}">
                        <i class="fas fa-music"></i>
                    </div>
                `;
            } else {
                albumArtHtml = `
                    <div class="uploaded-album-art" style="background: ${song.cover}">
                        <i class="fas fa-music"></i>
                    </div>
                `;
            }
            
            playlistItem.innerHTML = `
                ${albumArtHtml}
                <div class="playlist-item-info">
                    <h4>${song.title}</h4>
                    <p>${song.artist}</p>
                </div>
                <div class="playlist-item-actions">
                    <button class="delete-btn" data-index="${index}">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            `;
            
            playlistItem.addEventListener('click', (e) => {
                if (!e.target.closest('.delete-btn')) {
                    this.currentSongIndex = index;
                    this.loadSong(this.currentSongIndex);
                    if (!this.isPlaying) this.play();
                }
            });
            
            // Add delete functionality
            const deleteBtn = playlistItem.querySelector('.delete-btn');
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteSong(index);
            });
            
            this.playlist.appendChild(playlistItem);
        });
        
        this.playlistCount.textContent = `(${this.songs.length} song${this.songs.length !== 1 ? 's' : ''})`;
    }

    deleteSong(index) {
        const song = this.songs[index];
        
        // Revoke object URL for uploaded songs
        if (song.isUploaded) {
            URL.revokeObjectURL(song.src);
        }
        
        this.songs.splice(index, 1);
        
        // Adjust current song index if needed
        if (this.songs.length === 0) {
            this.currentSongIndex = 0;
            this.pause();
            this.audio.src = '';
            this.songTitle.textContent = "No Song Selected";
            this.songArtist.textContent = "Upload music to get started";
        } else if (index === this.currentSongIndex) {
            this.currentSongIndex = Math.min(this.currentSongIndex, this.songs.length - 1);
            this.loadSong(this.currentSongIndex);
            if (this.isPlaying) this.audio.play();
        } else if (index < this.currentSongIndex) {
            this.currentSongIndex--;
        }
        
        this.renderPlaylist();
        this.saveToLocalStorage();
        this.updateAudioStatus("Song removed from playlist", 'success');
    }

    updateActivePlaylistItem(activeIndex) {
        document.querySelectorAll('.playlist-item').forEach((item, index) => {
            if (index === activeIndex) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });
    }

    handleAudioError(e) {
        console.error("Audio error:", e);
        this.updateAudioStatus("Error playing audio. Trying next song...", 'error');
        
        // Try to play next song if current one fails
        setTimeout(() => {
            if (this.songs.length > 1) {
                this.nextSong();
            }
        }, 2000);
    }

    updateAudioStatus(message, type = 'info') {
        this.audioStatus.textContent = message;
        this.audioStatus.className = 'audio-status';
        if (type === 'error') {
            this.audioStatus.classList.add('error');
        } else if (type === 'success') {
            this.audioStatus.classList.add('success');
        }
    }

    formatTime(time) {
        if (isNaN(time)) return '0:00';
        const minutes = Math.floor(time / 60);
        const seconds = Math.floor(time % 60);
        return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
    }

    saveToLocalStorage() {
        // Only save uploaded songs
        const uploadedSongs = this.songs.filter(song => song.isUploaded);
        localStorage.setItem('musicPlayerSongs', JSON.stringify(uploadedSongs));
        localStorage.setItem('musicPlayerCurrentIndex', this.currentSongIndex.toString());
    }

    loadFromLocalStorage() {
        const savedSongs = localStorage.getItem('musicPlayerSongs');
        const savedIndex = localStorage.getItem('musicPlayerCurrentIndex');
        
        if (savedSongs) {
            const uploadedSongs = JSON.parse(savedSongs);
            this.songs = uploadedSongs;
            
            if (savedIndex && this.songs.length > 0) {
                this.currentSongIndex = parseInt(savedIndex);
            }
        }
    }

    updateDisplay() {
        this.renderPlaylist();
        
        if (this.songs.length > 0) {
            this.loadSong(this.currentSongIndex);
        } else {
            this.updateAudioStatus("Drag and drop music files anywhere to add them");
        }
    }
}

// Initialize the music player when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new MusicPlayer();
});