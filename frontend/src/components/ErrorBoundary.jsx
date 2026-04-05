// ERROR BOUNDARY COMPONENT - React error handling wrapper
// This class component catches JavaScript errors anywhere in the child component tree
// Features: error state management, error logging, graceful fallback UI
// Used to prevent entire application crashes from component errors
import React from "react";

// ERROR BOUNDARY CLASS COMPONENT
// React Error Boundaries must be class components (not functional components)
// They catch errors during rendering, in lifecycle methods, and in constructors
export default class ErrorBoundary extends React.Component {
  // CONSTRUCTOR AND INITIAL STATE
  // Initialize component with error tracking state
  constructor(props) {
    super(props);
    // ERROR STATE MANAGEMENT
    // hasError: boolean flag indicating if an error occurred
    // error: stores the actual error object for debugging
    this.state = { hasError: false, error: null };
  }

  // STATIC ERROR HANDLER
  // This lifecycle method is called when an error is thrown by a descendant component
  // It receives the error and returns new state to trigger error UI
  static getDerivedStateFromError(error) {
    // UPDATE STATE TO SHOW ERROR UI
    // Return new state object to trigger error boundary rendering
    return { hasError: true, error };
  }

  // ERROR LOGGING LIFECYCLE METHOD
  // Called after an error has been thrown by a descendant component
  // Used for error reporting and logging to external services
  componentDidCatch(error, info) {
    // ERROR LOGGING
    // Log error details to console for debugging
    // In production, this could send errors to monitoring services like Sentry
    console.error("ErrorBoundary caught:", error, info);
  }

  // RENDER METHOD
  // Conditionally render error UI or normal children based on error state
  render() {
    // ERROR STATE CHECK
    // If an error occurred, render fallback error UI
    if (this.state.hasError) {
      // FALLBACK ERROR UI
      // Simple error message display - could be enhanced with retry buttons, etc.
      return <h2>Something went wrong: {this.state.error.message}</h2>;
    }
    
    // NORMAL RENDERING
    // If no error, render children components normally
    return this.props.children;
  }
}
