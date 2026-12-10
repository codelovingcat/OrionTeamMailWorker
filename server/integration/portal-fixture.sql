-- Used only after a fresh CI installation in a disposable PostgreSQL database.
INSERT INTO private.portal_mail_config (origin) VALUES ('https://portal.example.invalid/');
INSERT INTO public.email_settings (setting_key,setting_value) VALUES
  ('enabled','true'),('sender_name','Fixture'),('sender_email','sender@example.invalid'),
  ('brevo_api_key','disabled-test-provider'),('daily_limit','100'),('retry_limit','3')
ON CONFLICT (setting_key) DO UPDATE SET setting_value=excluded.setting_value;
INSERT INTO public.tasks (id,title,assignee_id,deadline) VALUES
 ('20000000-0000-4000-8000-000000000001','Portal integration <task>','10000000-0000-4000-8000-000000000001',now()+interval '30 minutes'),
 ('20000000-0000-4000-8000-000000000002','Overdue <task>','10000000-0000-4000-8000-000000000001',now()-interval '1 minute'),
 ('20000000-0000-4000-8000-000000000003','Completed <task>','10000000-0000-4000-8000-000000000001',now()-interval '2 minutes');
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}',false);
UPDATE public.tasks SET status='completed' WHERE id='20000000-0000-4000-8000-000000000003';

-- Cleanup integration inserts manual queue records, so seed their FK target.
INSERT INTO public.email_templates (template_code,template_name,subject,html_content,is_active)
VALUES ('manual_compose','Manual compose fixture','{{subject}}','{{html_content}}',true)
ON CONFLICT (template_code) DO NOTHING;
