import { useEffect, useState } from 'react';

// Returns `value` only after the user has stopped changing it for `delay` ms.
// Without this, every keystroke in the search box would fire an API request.
export function useDebounce(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t); // cancel the timer if the value changes again
  }, [value, delay]);
  return debounced;
}