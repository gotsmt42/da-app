package com.tidtam.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

import androidx.core.app.RemoteInput;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/**
 * ปุ่มบนแจ้งเตือนแชท: ปิดแจ้งเตือน · ตอบกลับ — ทำได้โดยไม่ต้องเปิดแอป
 * สิทธิ์ = ตั๋วที่ server แนบมากับแจ้งเตือน ใช้ได้เฉพาะห้องนี้ 12 ชั่วโมง (server chatNotify.quickToken) ไม่ใช่รหัสล็อกอิน
 */
public class ChatActionReceiver extends BroadcastReceiver {
    private static final String API = "https://da-app-server.onrender.com/api"; // ตรงกับ src/shared/api/apiUrl.js

    @Override
    public void onReceive(Context context, Intent intent) {
        final Context ctx = context.getApplicationContext();
        final Bundle d = intent.getExtras() == null ? new Bundle() : new Bundle(intent.getExtras());
        final String action = String.valueOf(intent.getAction());
        Bundle typed = RemoteInput.getResultsFromIntent(intent);
        CharSequence got = typed == null ? null : typed.getCharSequence(ChatNotice.KEY_TEXT);
        final String reply = got == null ? "" : got.toString().trim();
        if (ChatNotice.REPLY.equals(action) && reply.isEmpty()) return;

        final PendingResult wait = goAsync();
        new Thread(() -> {
            try { run(ctx, d, action, reply); } finally { wait.finish(); }
        }).start();
    }

    private static void run(Context ctx, Bundle d, String action, String reply) {
        String title = d.getString("title", "");
        try {
            JSONObject body = new JSONObject().put("t", d.getString("t", ""));
            if (ChatNotice.REPLY.equals(action)) {
                ChatNotice.tell(ctx, d, title, "กำลังส่ง: " + reply, false); // ปิดวงหมุนของช่องตอบทันที
                body.put("message", reply).put("cid", "push-" + UUID.randomUUID());
            } else {
                body.put("action", ChatNotice.MUTE.equals(action) ? "mute" : "unmute");
            }
            post(d.getString("room", ""), body);
            if (ChatNotice.MUTE.equals(action)) ChatNotice.tell(ctx, d, title, "ปิดแจ้งเตือนห้องนี้แล้ว ยังเตือนเมื่อมีคน @ ถึงคุณ", true);
            else ChatNotice.clear(ctx, d);
        } catch (Exception e) {
            if (ChatNotice.REPLY.equals(action)) ChatNotice.tell(ctx, d, "ส่งข้อความไม่สำเร็จ", "“" + reply + "” แตะเพื่อเปิดห้องแล้วส่งใหม่", false);
            else ChatNotice.tell(ctx, d, title, (ChatNotice.MUTE.equals(action) ? "ปิด" : "เปิด") + "แจ้งเตือนไม่สำเร็จ แตะเพื่อเปิดห้อง", false);
        }
    }

    private static void post(String room, JSONObject body) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(API + "/chat/rooms/" + Uri.encode(room) + "/quick").openConnection();
        try {
            c.setRequestMethod("POST");
            c.setConnectTimeout(4000);
            c.setReadTimeout(5000); // ระบบให้เวลาปุ่มบนแจ้งเตือนราว 10 วินาที
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            try (OutputStream o = c.getOutputStream()) { o.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            if (c.getResponseCode() / 100 != 2) throw new IllegalStateException("HTTP " + c.getResponseCode());
        } finally {
            c.disconnect();
        }
    }
}
