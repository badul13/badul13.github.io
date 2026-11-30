// 브라우저에서만 아는 값 - 빌드 때 구운 HTML 과 어긋나지 않게, 이어받은(hydration) 뒤에만 실제 값을 줌
import { useSyncExternalStore } from 'react';

const never = () => () => {};

/** 브라우저에서 화면을 이어받은 뒤면 true */
export const useHydrated = () => useSyncExternalStore(never, () => true, () => false);

/** 미디어 쿼리 - 빌드 때는 false */
export function useMedia(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}
