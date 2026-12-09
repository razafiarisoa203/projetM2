import { useEffect } from 'react';

const usePageTitle = (title) => {
  useEffect(() => {
    document.title = title ? `${title} - SIG Urbain` : 'SIG Urbain';
  }, [title]);
};

export default usePageTitle;