-- DayList todos 테이블 생성
CREATE TABLE IF NOT EXISTS todos (
  id          TEXT    PRIMARY KEY,
  title       TEXT    NOT NULL,
  category    TEXT    NOT NULL CHECK (category IN ('work', 'personal', 'study')),
  completed   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  BIGINT  NOT NULL,
  updated_at  BIGINT  NOT NULL
);

-- RLS 활성화
ALTER TABLE todos ENABLE ROW LEVEL SECURITY;

-- 익명 사용자 전체 허용 정책 (개발/데모용)
CREATE POLICY "anon_all" ON todos
  FOR ALL TO anon
  USING (true)
  WITH CHECK (true);
