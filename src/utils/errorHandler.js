/**
 * Tour Ceylon Client Error Handler
 * Handles browser extension conflicts and network issues
 */

class TourCeylonErrorHandler {
    constructor() {
        this.setupGlobalErrorHandlers();
        this.setupClerkErrorHandling();
        this.setupExtensionConflictHandler();
    }

    setupGlobalErrorHandlers() {
        // Handle uncaught promise rejections
        window.addEventListener('unhandledrejection', (event) => {
            if (event.reason?.message?.includes('message channel closed')) {
                // Browser extension conflict - suppress the error
                event.preventDefault();
                console.warn('Browser extension conflict detected and handled:', event.reason.message);
                return;
            }
            
            if (event.reason?.message?.includes('ERR_NAME_NOT_RESOLVED')) {
                // DNS resolution issue
                console.error('DNS resolution error:', event.reason.message);
                this.handleNetworkError(event.reason);
                return;
            }
            
            // Log other unhandled rejections for debugging
            console.error('Unhandled promise rejection:', event.reason);
        });

        // Handle general errors
        window.addEventListener('error', (event) => {
            if (event.message?.includes('message channel closed')) {
                // Browser extension conflict - suppress the error
                event.preventDefault();
                return;
            }
        });
    }

    setupClerkErrorHandling() {
        // Override fetch for Clerk requests to add retry logic
        const originalFetch = window.fetch;
        
        window.fetch = async function(...args) {
            const [url, options = {}] = args;
            
            // Check if this is a Clerk request
            if (url.toString().includes('clerk.accounts.dev')) {
                return this.fetchWithRetry(originalFetch, url, options);
            }
            
            return originalFetch.apply(this, args);
        }.bind(this);
    }

    async fetchWithRetry(fetchFn, url, options, maxRetries = 3) {
        for (let i = 0; i < maxRetries; i++) {
            try {
                const response = await fetchFn(url, options);
                return response;
            } catch (error) {
                console.warn(`Clerk request attempt ${i + 1} failed:`, error.message);
                
                if (i === maxRetries - 1) {
                    throw error;
                }
                
                // Wait before retry with exponential backoff
                await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
            }
        }
    }

    setupExtensionConflictHandler() {
        // Intercept chrome.runtime messages that might conflict
        if (typeof chrome !== 'undefined' && chrome.runtime) {
            const originalSendMessage = chrome.runtime.sendMessage;
            
            chrome.runtime.sendMessage = function(...args) {
                try {
                    return originalSendMessage.apply(this, args);
                } catch (error) {
                    if (error.message.includes('message channel closed')) {
                        console.warn('Extension message channel closed - handled gracefully');
                        return Promise.resolve();
                    }
                    throw error;
                }
            };
        }
    }

    handleNetworkError(error) {
        // Show user-friendly error message
        const errorBanner = document.getElementById('network-error-banner');
        if (errorBanner) {
            errorBanner.style.display = 'block';
            errorBanner.textContent = 'Network connectivity issue detected. Please check your connection.';
        }
    }
}

// Initialize error handler when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new TourCeylonErrorHandler();
});

export default TourCeylonErrorHandler;
