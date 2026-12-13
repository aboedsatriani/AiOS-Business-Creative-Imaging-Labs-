import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorSummary: string | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorSummary: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let summary = 'Terjadi kendala saat memuat data studio.';
    try {
      const parsed = JSON.parse(error.message) as {
        operationType?: string;
        path?: string | null;
      };
      if (parsed && parsed.operationType) {
        summary = `Akses data (${parsed.operationType}) ditolak atau terputus. Silakan masuk ulang atau muat ulang sesi.`;
      }
    } catch {
      if (error.message) {
        summary = error.message;
      }
    }
    return { hasError: true, errorSummary: summary };
  }

  componentDidCatch(error: Error) {
    console.error('Studio ErrorBoundary caught error:', error);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorSummary: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#10182D] text-[#F4F7FB] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-[rgba(255,122,138,0.28)] bg-[#15203B]/90 p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#FF7A8A]">
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="font-display-editorial text-2xl font-semibold text-[#F4F7FB]">
                Sesi Studio Terhenti
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-[#A8B5CF]">
              {this.state.errorSummary}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-5 py-2 text-sm font-semibold text-[#10182D] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Pulihkan Tampilan</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
