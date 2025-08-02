// AI Space Mission Control - Main JavaScript

// Global variables
let currentUser = null;
let csrfToken = null;

// Initialize application
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    // Initialize tooltips
    initializeTooltips();
    
    // Initialize flash message auto-dismiss
    initializeFlashMessages();
    
    // Initialize real-time updates
    initializeRealTimeUpdates();
    
    // Initialize form validations
    initializeFormValidations();
    
    // Initialize charts if Chart.js is available
    if (typeof Chart !== 'undefined') {
        initializeCharts();
    }
    
    console.log('Space Mission Control System initialized');
}

// Tooltip Initialization
function initializeTooltips() {
    const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
    tooltipTriggerList.map(function (tooltipTriggerEl) {
        return new bootstrap.Tooltip(tooltipTriggerEl);
    });
}

// Flash Messages Auto-dismiss
function initializeFlashMessages() {
    const alerts = document.querySelectorAll('.alert');
    alerts.forEach(alert => {
        if (alert.classList.contains('alert-success') || alert.classList.contains('alert-info')) {
            setTimeout(() => {
                const bsAlert = new bootstrap.Alert(alert);
                bsAlert.close();
            }, 5000);
        }
    });
}

// Real-time Updates
function initializeRealTimeUpdates() {
    // Update timestamps every minute
    setInterval(updateTimestamps, 60000);
    
    // Check for system status updates every 30 seconds
    setInterval(checkSystemStatus, 30000);
    
    // Update dashboard stats every 5 minutes if on dashboard
    if (window.location.pathname === '/dashboard') {
        setInterval(updateDashboardStats, 300000);
    }
}

// Form Validations
function initializeFormValidations() {
    const forms = document.querySelectorAll('.needs-validation');
    forms.forEach(form => {
        form.addEventListener('submit', function(event) {
            if (!form.checkValidity()) {
                event.preventDefault();
                event.stopPropagation();
                
                // Focus on first invalid field
                const firstInvalid = form.querySelector(':invalid');
                if (firstInvalid) {
                    firstInvalid.focus();
                }
            }
            
            form.classList.add('was-validated');
        });
    });
}

// Chart Initialization
function initializeCharts() {
    // Risk Analysis Chart
    const riskChartCanvas = document.getElementById('riskAnalysisChart');
    if (riskChartCanvas) {
        createRiskAnalysisChart(riskChartCanvas);
    }
    
    // Mission Timeline Chart
    const timelineChartCanvas = document.getElementById('missionTimelineChart');
    if (timelineChartCanvas) {
        createMissionTimelineChart(timelineChartCanvas);
    }
    
    // Medical Status Chart
    const medicalChartCanvas = document.getElementById('medicalStatusChart');
    if (medicalChartCanvas) {
        createMedicalStatusChart(medicalChartCanvas);
    }
}

// Risk Analysis Chart
function createRiskAnalysisChart(canvas) {
    const ctx = canvas.getContext('2d');
    
    // Sample data - in production, this would come from the server
    const data = {
        labels: ['Technical', 'Environmental', 'Human', 'Operational'],
        datasets: [{
            label: 'Risk Score',
            data: [25, 45, 30, 35],
            backgroundColor: [
                'rgba(255, 99, 132, 0.8)',
                'rgba(255, 206, 86, 0.8)',
                'rgba(75, 192, 192, 0.8)',
                'rgba(153, 102, 255, 0.8)'
            ],
            borderColor: [
                'rgba(255, 99, 132, 1)',
                'rgba(255, 206, 86, 1)',
                'rgba(75, 192, 192, 1)',
                'rgba(153, 102, 255, 1)'
            ],
            borderWidth: 2
        }]
    };
    
    new Chart(ctx, {
        type: 'radar',
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                r: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        stepSize: 20
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                title: {
                    display: true,
                    text: 'Risk Category Analysis'
                }
            }
        }
    });
}

// Mission Timeline Chart
function createMissionTimelineChart(canvas) {
    const ctx = canvas.getContext('2d');
    
    const data = {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        datasets: [{
            label: 'Scheduled Missions',
            data: [12, 15, 8, 20, 18, 25],
            borderColor: 'rgb(102, 126, 234)',
            backgroundColor: 'rgba(102, 126, 234, 0.1)',
            tension: 0.4,
            fill: true
        }, {
            label: 'Completed Missions',
            data: [10, 14, 7, 18, 16, 22],
            borderColor: 'rgb(40, 167, 69)',
            backgroundColor: 'rgba(40, 167, 69, 0.1)',
            tension: 0.4,
            fill: true
        }]
    };
    
    new Chart(ctx, {
        type: 'line',
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: {
                    display: true,
                    text: 'Mission Timeline'
                }
            },
            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
}

// Medical Status Chart
function createMedicalStatusChart(canvas) {
    const ctx = canvas.getContext('2d');
    
    const data = {
        labels: ['Cleared', 'Pending', 'Requires Follow-up', 'Not Cleared'],
        datasets: [{
            data: [65, 20, 10, 5],
            backgroundColor: [
                'rgba(40, 167, 69, 0.8)',
                'rgba(255, 193, 7, 0.8)',
                'rgba(255, 126, 20, 0.8)',
                'rgba(220, 53, 69, 0.8)'
            ],
            borderColor: [
                'rgba(40, 167, 69, 1)',
                'rgba(255, 193, 7, 1)',
                'rgba(255, 126, 20, 1)',
                'rgba(220, 53, 69, 1)'
            ],
            borderWidth: 2
        }]
    };
    
    new Chart(ctx, {
        type: 'doughnut',
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: {
                    display: true,
                    text: 'Medical Clearance Status'
                },
                legend: {
                    position: 'bottom'
                }
            }
        }
    });
}

// Utility Functions
function updateTimestamps() {
    const timeElements = document.querySelectorAll('[data-timestamp]');
    timeElements.forEach(element => {
        const timestamp = parseInt(element.dataset.timestamp);
        const date = new Date(timestamp);
        element.textContent = formatTimeAgo(date);
    });
}

function formatTimeAgo(date) {
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    
    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`;
    if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)} days ago`;
    
    return date.toLocaleDateString();
}

function checkSystemStatus() {
    // Check if we're authenticated and on a protected page
    if (document.querySelector('.navbar')) {
        fetch('/api/system/status', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.status === 'ok') {
                updateSystemStatusIndicator('operational');
            } else {
                updateSystemStatusIndicator('warning');
            }
        })
        .catch(error => {
            updateSystemStatusIndicator('error');
        });
    }
}

function updateSystemStatusIndicator(status) {
    const indicator = document.querySelector('.system-status-indicator');
    if (indicator) {
        indicator.className = `system-status-indicator status-${status}`;
        
        const statusText = {
            'operational': 'Operational',
            'warning': 'Warning',
            'error': 'Error'
        };
        
        indicator.textContent = statusText[status] || 'Unknown';
    }
}

function updateDashboardStats() {
    fetch('/dashboard/stats', {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json'
        }
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            updateStatsCards(data.data);
        }
    })
    .catch(error => {
        console.error('Error updating dashboard stats:', error);
    });
}

function updateStatsCards(stats) {
    // Update mission stats
    const missionCards = {
        'total-missions': stats.missions?.total || 0,
        'active-missions': stats.missions?.active || 0,
        'upcoming-missions': stats.missions?.upcoming || 0
    };
    
    Object.entries(missionCards).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) {
            animateNumber(element, parseInt(element.textContent), value);
        }
    });
}

function animateNumber(element, start, end) {
    const duration = 1000;
    const startTime = performance.now();
    
    function updateNumber(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        const current = Math.floor(start + (end - start) * progress);
        element.textContent = current;
        
        if (progress < 1) {
            requestAnimationFrame(updateNumber);
        }
    }
    
    requestAnimationFrame(updateNumber);
}

// API Helper Functions
function apiRequest(url, options = {}) {
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest'
        }
    };
    
    if (csrfToken) {
        defaultOptions.headers['X-CSRF-Token'] = csrfToken;
    }
    
    const mergedOptions = { ...defaultOptions, ...options };
    
    return fetch(url, mergedOptions)
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        });
}

// Search functionality
function initializeSearch() {
    const searchInputs = document.querySelectorAll('.search-input');
    
    searchInputs.forEach(input => {
        let searchTimeout;
        
        input.addEventListener('input', function() {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                performSearch(this.value, this.dataset.searchType);
            }, 300);
        });
    });
}

function performSearch(query, type) {
    if (query.length < 2) return;
    
    const endpoint = `/api/search/${type}`;
    
    apiRequest(`${endpoint}?q=${encodeURIComponent(query)}`)
        .then(data => {
            displaySearchResults(data, type);
        })
        .catch(error => {
            console.error('Search error:', error);
        });
}

function displaySearchResults(results, type) {
    const resultsContainer = document.getElementById(`${type}-search-results`);
    if (!resultsContainer) return;
    
    resultsContainer.innerHTML = '';
    
    if (results.length === 0) {
        resultsContainer.innerHTML = '<div class="text-muted p-2">No results found</div>';
        return;
    }
    
    results.forEach(result => {
        const resultElement = createSearchResultElement(result, type);
        resultsContainer.appendChild(resultElement);
    });
    
    resultsContainer.style.display = 'block';
}

function createSearchResultElement(result, type) {
    const div = document.createElement('div');
    div.className = 'search-result-item p-2 border-bottom';
    div.innerHTML = `
        <div class="fw-semibold">${result.name || result.title}</div>
        <div class="text-muted small">${result.description || result.email}</div>
    `;
    
    div.addEventListener('click', () => {
        selectSearchResult(result, type);
    });
    
    return div;
}

function selectSearchResult(result, type) {
    // Handle search result selection based on type
    const event = new CustomEvent('searchResultSelected', {
        detail: { result, type }
    });
    
    document.dispatchEvent(event);
}

// Risk level color coding
function getRiskLevelColor(level) {
    const colors = {
        'very_low': '#28a745',
        'low': '#20c997',
        'medium': '#ffc107',
        'high': '#fd7e14',
        'very_high': '#dc3545',
        'critical': '#721c24'
    };
    
    return colors[level] || '#6c757d';
}

// Status badge color coding
function getStatusBadgeClass(status) {
    const classes = {
        'planning': 'bg-secondary',
        'scheduled': 'bg-primary',
        'active': 'bg-success',
        'completed': 'bg-info',
        'cancelled': 'bg-danger',
        'delayed': 'bg-warning text-dark',
        'pending': 'bg-warning text-dark',
        'approved': 'bg-success',
        'rejected': 'bg-danger',
        'expired': 'bg-secondary'
    };
    
    return classes[status] || 'bg-secondary';
}

// Loading state management
function showLoading(element, text = 'Loading...') {
    const originalContent = element.innerHTML;
    element.dataset.originalContent = originalContent;
    
    element.innerHTML = `
        <div class="d-flex align-items-center justify-content-center">
            <div class="loading-spinner me-2"></div>
            ${text}
        </div>
    `;
    
    element.disabled = true;
}

function hideLoading(element) {
    const originalContent = element.dataset.originalContent;
    if (originalContent) {
        element.innerHTML = originalContent;
        delete element.dataset.originalContent;
    }
    
    element.disabled = false;
}

// Modal helpers
function showModal(modalId, data = {}) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    
    // Populate modal with data if provided
    Object.entries(data).forEach(([key, value]) => {
        const element = modal.querySelector(`[data-field="${key}"]`);
        if (element) {
            if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
                element.value = value;
            } else {
                element.textContent = value;
            }
        }
    });
    
    const bsModal = new bootstrap.Modal(modal);
    bsModal.show();
}

// Export functions for global use
window.SpaceMissionControl = {
    apiRequest,
    showLoading,
    hideLoading,
    showModal,
    getRiskLevelColor,
    getStatusBadgeClass,
    formatTimeAgo
};
