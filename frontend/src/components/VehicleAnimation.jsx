
import './VehicleAnimation.css';

function VehicleAnimation() {
  return (
    <div className="vehicle-animation breakdown-scene">

      {/* Background */}
      <div className="breakdown-sun"></div>
      <div className="breakdown-cloud cloud-one"></div>
      <div className="breakdown-cloud cloud-two"></div>

      {/* Road */}
      <div className="breakdown-road">
        <div className="breakdown-road-line"></div>
      </div>

      {/* Smoke from vehicle */}
      <div className="smoke-container">
        <span className="smoke smoke-one"></span>
        <span className="smoke smoke-two"></span>
        <span className="smoke smoke-three"></span>
      </div>

      {/* Broken vehicle */}
      <div className="broken-car">

        <div className="broken-car-shadow"></div>

        {/* Car roof */}
        <div className="broken-car-roof">
          <div className="broken-window window-left"></div>
          <div className="broken-window window-right"></div>
        </div>

        {/* Car body */}
        <div className="broken-car-body">
          <div className="broken-car-front">
            <div className="broken-headlight"></div>
            <div className="broken-bumper"></div>
          </div>

          <div className="broken-car-door-line"></div>

          {/* Hazard light */}
          <div className="hazard-light"></div>

          {/* Wheels */}
          <div className="broken-wheel wheel-left">
            <div className="broken-wheel-center"></div>
          </div>

          <div className="broken-wheel wheel-right">
            <div className="broken-wheel-center"></div>
          </div>
        </div>

        {/* Open bonnet */}
        <div className="broken-bonnet"></div>

      </div>

      {/* Warning triangle */}
      <div className="warning-triangle">
        <div className="warning-triangle-inner">
          <span>!</span>
        </div>
      </div>

      {/* Emergency assistance indicator */}
      <div className="assistance-indicator">
        <span className="assistance-pulse"></span>
        <span className="assistance-icon">!</span>
      </div>

      {/* Caption */}
      <div className="breakdown-caption">
        <span className="caption-status-dot"></span>
        Vehicle trouble? We are here to help!
        <span className="caption-status-dot"></span>
      </div>

    </div>
  );
}

export default VehicleAnimation;
