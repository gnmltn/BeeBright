import { Navigate } from 'react-router-dom';
import PropTypes from 'prop-types';

function PublicRoute({ children, isAuthenticated }) {
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="animate-fade-in">
      {children}
    </div>
  );
}

PublicRoute.propTypes = {
  children: PropTypes.node.isRequired,
  isAuthenticated: PropTypes.bool.isRequired
};

export default PublicRoute;