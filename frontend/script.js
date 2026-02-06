const API_URL = 'http://localhost:8000';

// DOM Elements
const navGallery = document.getElementById('nav-gallery');
const navSearch = document.getElementById('nav-search');
const gallerySection = document.getElementById('gallery-section');
const searchSection = document.getElementById('search-section');

const fileUpload = document.getElementById('file-upload');
const galleryGrid = document.getElementById('gallery-grid');

const webcam = document.getElementById('webcam');
const canvas = document.getElementById('canvas');
const captureBtn = document.getElementById('capture-btn');
const searchUpload = document.getElementById('search-upload');
const resultsGrid = document.getElementById('results-grid');

const loadingOverlay = document.getElementById('loading-overlay');
const loadingText = document.getElementById('loading-text');
const toast = document.getElementById('toast');

// Navigation Toggle
navGallery.addEventListener('click', () => {
    setActiveSection('gallery');
    loadGallery();
});

navSearch.addEventListener('click', () => {
    setActiveSection('search');
    startWebcam();
});

function setActiveSection(section) {
    if (section === 'gallery') {
        navGallery.classList.add('active');
        navSearch.classList.remove('active');
        gallerySection.classList.add('active');
        searchSection.classList.remove('active');
        stopWebcam();
    } else {
        navSearch.classList.add('active');
        navGallery.classList.remove('active');
        searchSection.classList.add('active');
        gallerySection.classList.remove('active');
    }
}

// Loading States
function showLoading(text = 'Processing...') {
    loadingText.textContent = text;
    loadingOverlay.classList.remove('hidden');
}

function hideLoading() {
    loadingOverlay.classList.add('hidden');
}

// Toast Notifications
function showToast(message, type = 'info') {
    toast.textContent = message;
    toast.style.borderLeftColor = type === 'error' ? '#ef4444' : '#6366f1';
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3000);
}

const dropZone = document.getElementById('drop-zone');
const progressContainer = document.getElementById('upload-progress-container');
const progressFill = document.getElementById('progress-fill');
const progressStatus = document.getElementById('progress-status');
const progressPercent = document.getElementById('progress-percent');

// Drag and Drop Events
dropZone.addEventListener('click', () => fileUpload.click());

['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, e => {
        e.preventDefault();
        e.stopPropagation();
    });
});

['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'));
});

['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'));
});

dropZone.addEventListener('drop', (e) => {
    const files = e.dataTransfer.files;
    if (files.length) handleBatchUpload(files);
});

// Gallery Logic
fileUpload.addEventListener('change', (e) => {
    if (e.target.files.length) handleBatchUpload(e.target.files);
});

async function handleBatchUpload(files) {
    progressContainer.classList.remove('hidden');
    let successCount = 0;
    let failCount = 0;
    const total = files.length;

    for (let i = 0; i < total; i++) {
        const file = files[i];
        const percent = Math.round(((i + 1) / total) * 100); // Calculate based on completed files

        progressStatus.textContent = `Uploading ${i + 1} of ${total}: ${file.name}`;
        progressPercent.textContent = `${percent}%`;
        progressFill.style.width = `${percent}%`;

        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await fetch(`${API_URL}/upload`, {
                method: 'POST',
                body: formData
            });

            if (response.ok) {
                successCount++;
            } else {
                failCount++;
            }
        } catch (error) {
            failCount++;
        }
    }

    progressFill.style.width = '100%';
    progressPercent.textContent = '100%';
    progressStatus.textContent = `Completed: ${successCount} success, ${failCount} failed.`;

    setTimeout(() => {
        progressContainer.classList.add('hidden');
        loadGallery();
    }, 3000);
}

async function loadGallery() {
    try {
        const response = await fetch(`${API_URL}/gallery`);
        const data = await response.json();

        if (data.length === 0) {
            galleryGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fa-regular fa-image"></i>
                    <p>No photos uploaded yet. Start by adding some to your gallery!</p>
                </div>`;
            return;
        }

        galleryGrid.innerHTML = data.map(item => `
            <div class="image-card">
                <img src="${API_URL}${item.url}" alt="${item.filename}">
            </div>
        `).join('');
    } catch (error) {
        showToast('Error loading gallery.', 'error');
    }
}

// Search Logic & Webcam
let stream = null;

async function startWebcam() {
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        webcam.srcObject = stream;
    } catch (err) {
        showToast('Webcam access denied.', 'error');
    }
}

function stopWebcam() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }
}

captureBtn.addEventListener('click', async () => {
    const context = canvas.getContext('2d');
    canvas.width = webcam.videoWidth;
    canvas.height = webcam.videoHeight;
    context.drawImage(webcam, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(async (blob) => {
        const file = new File([blob], "capture.jpg", { type: "image/jpeg" });
        await performSearch(file);
    }, 'image/jpeg');
});

searchUpload.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) await performSearch(file);
});

async function performSearch(file) {
    showLoading('Searching for face matches...');

    const formData = new FormData();
    formData.append('file', file);

    try {
        const response = await fetch(`${API_URL}/search`, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.detail || 'Search failed');
        }

        const data = await response.json();
        displaySearchResults(data.results);
    } catch (error) {
        showToast(error.message, 'error');
        resultsGrid.innerHTML = `<div class="placeholder-text">${error.message}</div>`;
    } finally {
        hideLoading();
    }
}

function displaySearchResults(results) {
    if (!results || results.length === 0) {
        resultsGrid.innerHTML = '<div class="placeholder-text">No matches found in the gallery.</div>';
        return;
    }

    resultsGrid.innerHTML = results.map(item => `
        <div class="image-card" style="position: relative">
            <div class="similarity-badge">${Math.round(item.similarity * 100)}% Match</div>
            <img src="${API_URL}${item.url}" alt="${item.filename}">
        </div>
    `).join('');
}

// Initial Load
loadGallery();
