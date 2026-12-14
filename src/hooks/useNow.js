import { useEffect, useState } from 'react';

export default function useNow(step = 1000) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const intervalId = setInterval(() => {
      setNow(Date.now());
    }, step);

    return () => clearInterval(intervalId);
  }, [step]);

  return now;
}
