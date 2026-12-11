import { Component, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

export class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <>
        <div className="scene-fallback">
          <span className="fallback-bowl">麺</span>
          <p>Một tô mì, một chút tận tâm.</p>
        </div>
        <div className="scene-controls">
          <Link to="/thuc-don">Khám phá thực đơn</Link>
        </div>
      </>
    );
  }
}
