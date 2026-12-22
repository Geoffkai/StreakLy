//dummy values so unit tests can never reach a real service. plain assignment runs
//before app.ts imports dotenv/config, which never overrides keys that are already set
process.env.DATABASE_URL = "postgresql://unit:unit@127.0.0.1:1/unit";
process.env.SUPABASE_URL = "http://127.0.0.1:1";
process.env.SUPABASE_ANON_KEY = "unit";
process.env.SUPABASE_SERVICE_ROLE_KEY = "unit";
process.env.RATE_LIMIT = "off";
