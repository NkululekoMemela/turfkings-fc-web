package com.fiveasidesnearme.app;

import android.app.PendingIntent;
import android.content.Context;
import android.graphics.Bitmap;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import org.json.JSONObject;

/** Native match layout. Device notification text colours remain in control. */
final class FanmMatchNotificationLayout {
    static String home(JSONObject data) { return data.optString("homeName", data.optString("homeClubName", "")); }
    static String away(JSONObject data) { return data.optString("awayName", data.optString("awayClubName", "")); }
    static String homeLogo(JSONObject data) { return data.optString("homeLogo", data.optString("homeCrestUrl", "")); }
    static String awayLogo(JSONObject data) { return data.optString("awayLogo", data.optString("awayCrestUrl", "")); }
    static boolean supports(JSONObject data) { return !home(data).trim().isEmpty() && !away(data).trim().isEmpty(); }
    static String shortName(String name) {
        String clean = name.trim().replaceAll("\\s+", " ");
        if (clean.length() <= 7) return clean;
        StringBuilder initials = new StringBuilder();
        for (String word : clean.split(" ")) if (!word.isEmpty() && initials.length() < 4) initials.appendCodePoint(word.codePointAt(0));
        return initials.length() > 1 ? initials.toString().toUpperCase(java.util.Locale.ROOT) : clean.substring(0, Math.min(7, clean.length()));
    }
    static RemoteViews create(Context context, JSONObject data, boolean expanded, PendingIntent close) {
        RemoteViews view = new RemoteViews(context.getPackageName(), expanded ? R.layout.fanm_match_expanded : R.layout.fanm_match_compact);
        String a = home(data), b = away(data);
        String goalsA = data.optString("goalsA", ""), goalsB = data.optString("goalsB", "");
        boolean scored = goalsA.matches("[0-9]{1,3}") && goalsB.matches("[0-9]{1,3}");
        String centre = scored ? goalsA + " – " + goalsB : data.optString("kickoffLabel", "VS");
        if (centre.trim().isEmpty()) centre = "VS";
        String phase = "field_live_score".equals(data.optString("type"))
            ? FanmScorePolicy.phaseLabel(data.optString("status"), data.optString("phase"))
            : data.optString("matchStatusLabel", "Match update");
        view.setTextViewText(R.id.fanm_score_home, expanded ? a : shortName(a));
        view.setTextViewText(R.id.fanm_score_away, expanded ? b : shortName(b));
        view.setTextViewText(R.id.fanm_score_number, centre);
        view.setTextViewText(R.id.fanm_score_phase, phase);
        view.setContentDescription(R.id.fanm_score_home_logo, a);
        view.setContentDescription(R.id.fanm_score_away_logo, b);
        view.setImageViewBitmap(R.id.fanm_score_home_logo, FanmNotificationPresenter.sourcePlaceholder(a));
        view.setImageViewBitmap(R.id.fanm_score_away_logo, FanmNotificationPresenter.sourcePlaceholder(b));
        view.setViewVisibility(R.id.fanm_score_close, close == null || !expanded ? View.GONE : View.VISIBLE);
        if (close != null) view.setOnClickPendingIntent(R.id.fanm_score_close, close);
        if (expanded) {
            String venue = data.optString("venueName", "").trim();
            String date = data.optString("matchDateLabel", "").trim();
            String detail = date.isEmpty() ? venue : date + (venue.isEmpty() ? "" : " · " + venue);
            view.setTextViewText(R.id.fanm_match_venue, detail);
            view.setViewVisibility(R.id.fanm_match_venue, detail.isEmpty() ? View.GONE : View.VISIBLE);
            String scorer = data.optString("goalScorer", "").trim(), minute = data.optString("goalMinute", "");
            boolean goal = !scorer.isEmpty() && ("home".equals(data.optString("goalSide")) || "away".equals(data.optString("goalSide")));
            view.setTextViewText(R.id.fanm_match_goal, goal ? "Goal · " + scorer + (minute.matches("[0-9]{1,3}") ? " · " + minute + "′" : "") : "");
            view.setViewVisibility(R.id.fanm_match_goal, goal ? View.VISIBLE : View.GONE);
        }
        return view;
    }
    static void logos(RemoteViews view, Bitmap home, Bitmap away) {
        if (home != null) view.setImageViewBitmap(R.id.fanm_score_home_logo, home);
        if (away != null) view.setImageViewBitmap(R.id.fanm_score_away_logo, away);
    }
    static void apply(NotificationCompat.Builder builder, RemoteViews small, RemoteViews big) {
        builder.setStyle(new NotificationCompat.DecoratedCustomViewStyle())
            .setCustomContentView(small).setCustomBigContentView(big).setCustomHeadsUpContentView(small);
    }
    private FanmMatchNotificationLayout() {}
}
