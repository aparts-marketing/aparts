import { Component, type ErrorInfo, type ReactNode } from "react";
import { HomeSection } from "./HomeSection";
import { SectionErrorState } from "./SectionErrorState";

export interface SectionErrorBoundaryProps {
  sectionId: string;
  sectionTitle: string;
  fallbackMessage?: string;
  className?: string;
  children: ReactNode;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
}

/**
 * Lightweight section-level React error boundary so a render failure in one
 * Home Screen section never disrupts sibling sections or displays fake zeros.
 */
export class SectionErrorBoundary extends Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  state: SectionErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SectionErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error details intentionally kept silent in production UI.
  }

  private handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <HomeSection
          id={this.props.sectionId}
          title={this.props.sectionTitle}
          plain
          className={this.props.className}
        >
          <SectionErrorState
            testId={`section-error-${this.props.sectionId}`}
            message={
              this.props.fallbackMessage ??
              `Unable to display ${this.props.sectionTitle}.`
            }
            onRetry={this.handleRetry}
          />
        </HomeSection>
      );
    }
    return this.props.className ? (
      <div className={["min-w-0", this.props.className].join(" ")}>
        {this.props.children}
      </div>
    ) : (
      this.props.children
    );
  }
}
