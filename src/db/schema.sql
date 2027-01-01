CREATE TABLE IF NOT EXISTS counters (
  name TEXT PRIMARY KEY,
  value INT NOT NULL CHECK (value >= 0)
);

INSERT INTO counters (name, value)
VALUES ('invoice_number', 0)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  number INT UNIQUE NOT NULL CHECK (number > 0),
  idempotency_key UUID UNIQUE NOT NULL,
  client_name TEXT NOT NULL,
  itbis_mode TEXT NOT NULL CHECK (itbis_mode IN ('mas', 'incluido')),
  discount_bp INT NOT NULL CHECK (discount_bp >= 0 AND discount_bp <= 10000),
  subtotal_cents BIGINT NOT NULL CHECK (subtotal_cents >= 0),
  discount_cents BIGINT NOT NULL CHECK (discount_cents >= 0),
  itbis_cents BIGINT NOT NULL CHECK (itbis_cents >= 0),
  total_cents BIGINT NOT NULL CHECK (total_cents >= 0),
  status TEXT NOT NULL CHECK (status IN ('sending', 'accepted', 'rejected', 'no_response')),
  confirmation_code TEXT,
  rejection_reason TEXT,
  sim_mode TEXT NOT NULL CHECK (sim_mode IN ('automatico', 'aceptar', 'rechazar', 'sin_respuesta_primera')),
  fingerprint TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS invoice_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit_price_cents BIGINT NOT NULL CHECK (unit_price_cents > 0)
);

CREATE TABLE IF NOT EXISTS attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  result TEXT NOT NULL,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invoices_fingerprint ON invoices (fingerprint);
CREATE INDEX IF NOT EXISTS idx_invoice_lines_invoice_id ON invoice_lines (invoice_id);
CREATE INDEX IF NOT EXISTS idx_attempts_invoice_id ON attempts (invoice_id);
