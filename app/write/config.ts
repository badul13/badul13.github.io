// Worker 주소 (비밀값 아님). 가짜 Worker 로 시험할 때는 빌드할 때 VITE_WRITE_API 로 바꿈
export const WRITE_API: string = import.meta.env.VITE_WRITE_API ?? 'https://badul13-write.badul13.workers.dev';

// 작성 위치마다 본문에 미리 깔아 두는 뼈대
export const COLLECTIONS = [
  {
    id: 'posts',
    label: 'Post',
    template: [
      '무엇을 다루는 글인지, 결론이 무엇인지 두어 줄.',
      '',
      '## 문제 상황',
      '',
      '',
      '## 원인을 찾은 과정',
      '',
      '처음 의심한 것과 실제 원인.',
      '',
      '## 해결',
      '',
      '',
      '## 배운 것',
      '',
    ].join('\n'),
  },
  {
    id: 'study',
    label: 'Study',
    template: ['## 학습 내용', '', '', '## 핵심 정리', '', '', '## 실습', '', '', '## 참고 자료', ''].join('\n'),
  },
  {
    id: 'work',
    label: 'Work',
    template: ['## 상황', '', '', '## 대응', '', '', '## 정리', '', '', '## 적용 계획', ''].join('\n'),
  },
  {
    id: 'diary',
    label: 'Diary',
    template: ['## 회사', '', '', '## 개인 공부', '', '', '## 기타', ''].join('\n'),
  },
] as const;

export type CollectionId = (typeof COLLECTIONS)[number]['id'];

export const isCollection = (value: unknown): value is CollectionId => COLLECTIONS.some((c) => c.id === value);

export const templateOf = (id: CollectionId) => COLLECTIONS.find((c) => c.id === id)!.template;
