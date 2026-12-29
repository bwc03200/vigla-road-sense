CREATE OR REPLACE FUNCTION public.confirm_hazard(hazard_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid := auth.uid();
  v_hazard uuid := hazard_id;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  INSERT INTO public.hazard_votes (hazard_id, user_id, vote_type)
  VALUES (v_hazard, v_user, 'confirm')
  ON CONFLICT ON CONSTRAINT hazard_votes_unique_user DO UPDATE SET vote_type = EXCLUDED.vote_type;
  UPDATE public.hazard_reports SET
    confirmed_count = (SELECT count(*) FROM public.hazard_votes v WHERE v.hazard_id = v_hazard AND v.vote_type = 'confirm'),
    denied_count    = (SELECT count(*) FROM public.hazard_votes v WHERE v.hazard_id = v_hazard AND v.vote_type = 'deny')
  WHERE id = v_hazard AND expires_at > now();
END;
$$;

CREATE OR REPLACE FUNCTION public.deny_hazard(hazard_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid := auth.uid();
  v_hazard uuid := hazard_id;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  INSERT INTO public.hazard_votes (hazard_id, user_id, vote_type)
  VALUES (v_hazard, v_user, 'deny')
  ON CONFLICT ON CONSTRAINT hazard_votes_unique_user DO UPDATE SET vote_type = EXCLUDED.vote_type;
  UPDATE public.hazard_reports SET
    confirmed_count = (SELECT count(*) FROM public.hazard_votes v WHERE v.hazard_id = v_hazard AND v.vote_type = 'confirm'),
    denied_count    = (SELECT count(*) FROM public.hazard_votes v WHERE v.hazard_id = v_hazard AND v.vote_type = 'deny')
  WHERE id = v_hazard AND expires_at > now();
END;
$$;

CREATE OR REPLACE FUNCTION public.join_convoy(_code text, _display_name text)
RETURNS public.convoys LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid := auth.uid();
  v_convoy public.convoys;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_convoy FROM public.convoys WHERE code = upper(trim(_code)) AND ended_at IS NULL;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO public.convoy_members (convoy_id, user_id, display_name)
  VALUES (v_convoy.id, v_user, _display_name)
  ON CONFLICT (convoy_id, user_id) DO UPDATE SET display_name = EXCLUDED.display_name, last_seen = now();
  RETURN v_convoy;
END;
$$;
REVOKE ALL ON FUNCTION public.join_convoy(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_convoy(text, text) TO authenticated;