package com.tidtam.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.os.Build;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;

import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationChannelCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.Person;
import androidx.core.app.RemoteInput;
import androidx.core.content.pm.ShortcutInfoCompat;
import androidx.core.content.pm.ShortcutManagerCompat;
import androidx.core.graphics.drawable.IconCompat;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * แจ้งเตือนแชทแบบแอปแชท (28 ธ.ค. 2569 ผู้ใช้: "การแจ้งเตือนแชทอยากให้เป็นรูปแบบนี้" — ภาพของ LINE)
 *   รูปคนส่งมีไอคอนแอปซ้อนมุม · ชื่อโครงการ · ชื่อคนส่ง · ข้อความ · ปุ่ม ปิดแจ้งเตือน กับ ตอบกลับ
 *   รูปซ้อนไอคอนขึ้นเมื่อแจ้งเตือนเป็น "บทสนทนา" (Android 11+): MessagingStyle + shortcut ของห้อง
 *   เครื่องเก่ากว่านั้นได้ข้อความและปุ่มครบ รูปอยู่ด้านขวา
 */
final class ChatNotice {
    static final String CHANNEL = "tidtam_chat"; // ช่องเดียวกับที่หน้าเว็บสร้าง (src/native/nativePush.js)
    static final int ID = 0;                     // เหมือน Firebase: แยกกันด้วย tag → หน้าเว็บลบตอนเปิดห้องได้ด้วยวิธีเดิม
    static final String REPLY = "com.tidtam.app.CHAT_REPLY";
    static final String MUTE = "com.tidtam.app.CHAT_MUTE";
    static final String UNMUTE = "com.tidtam.app.CHAT_UNMUTE";
    static final String KEY_TEXT = "text_reply";
    private static final String[] KEYS = { "url", "tag", "nid", "kind", "room", "t", "title", "who", "icon", "job" };

    private ChatNotice() {}

    /** ข้อความใหม่ — ต่อท้ายข้อความเดิมของห้องที่ยังค้างอยู่ในแถบแจ้งเตือน */
    static void show(Context ctx, Bundle d, String messageId) {
        String tag = d.getString("tag", "");
        String title = d.getString("title", "");
        String who = d.getString("who", "");
        Bitmap face = face(d.getString("icon", ""), who);
        IconCompat icon = IconCompat.createWithBitmap(face);
        Person sender = new Person.Builder().setName(who.isEmpty() ? title : who).setKey(who).setIcon(icon).build();

        NotificationCompat.MessagingStyle style = current(ctx, tag);
        if (style == null) style = new NotificationCompat.MessagingStyle(new Person.Builder().setName("คุณ").build());
        style.setConversationTitle(title).setGroupConversation(true);
        style.addMessage(d.getString("text", ""), System.currentTimeMillis(), sender);

        NotificationCompat.Builder n = base(ctx, d, messageId)
            .setStyle(style)
            .setContentTitle(title)
            .setContentText(who + ": " + d.getString("text", ""))
            .setLargeIcon(face)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL);
        String job = d.getString("job", "");
        if (!job.isEmpty()) n.setSubText(job);
        int unread = number(d.getString("badge", ""));
        if (unread > 0) n.setNumber(unread);
        String shortcut = shortcut(ctx, d, icon, sender);
        if (shortcut != null) n.setShortcutId(shortcut);

        if (!d.getString("t", "").isEmpty()) {
            n.addAction(new NotificationCompat.Action.Builder(0, "ปิดแจ้งเตือน", action(ctx, d, MUTE, false))
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MUTE).setShowsUserInterface(false).build());
            n.addAction(new NotificationCompat.Action.Builder(0, "ตอบกลับ", action(ctx, d, REPLY, true))
                .addRemoteInput(new RemoteInput.Builder(KEY_TEXT).setLabel("พิมพ์ข้อความ").build())
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY).setAllowGeneratedReplies(true).setShowsUserInterface(false).build());
        }
        // ปิดอันเดิมก่อน = เด้งทับหน้าจอทุกครั้ง ไม่ใช่แค่แก้ของเดิมเงียบๆ (Samsung)
        NotificationManagerCompat.from(ctx).cancel(tag, ID);
        post(ctx, tag, n.build());
    }

    /** บอกผลของปุ่มเงียบๆ ในที่เดิม */
    static void tell(Context ctx, Bundle d, String title, String text, boolean canUnmute) {
        NotificationCompat.Builder n = base(ctx, d, "tell").setContentTitle(title).setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text)).setSilent(true);
        if (canUnmute) n.addAction(new NotificationCompat.Action.Builder(0, "เปิดแจ้งเตือนอีกครั้ง", action(ctx, d, UNMUTE, false)).build());
        post(ctx, d.getString("tag", ""), n.build());
    }

    static void clear(Context ctx, Bundle d) {
        NotificationManagerCompat.from(ctx).cancel(d.getString("tag", ""), ID);
    }

    private static NotificationCompat.Builder base(Context ctx, Bundle d, String messageId) {
        NotificationManagerCompat.from(ctx).createNotificationChannel(new NotificationChannelCompat.Builder(CHANNEL, NotificationManagerCompat.IMPORTANCE_MAX)
            .setName("แชทงาน").setDescription("ข้อความใหม่ในห้องแชทของงาน").setVibrationEnabled(true).build());
        PendingIntent open = PendingIntent.getActivity(ctx, request(d, "open"), openIntent(ctx, d, messageId), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(ctx, CHANNEL).setSmallIcon(R.drawable.ic_stat_tidtam).setColor(Color.parseColor("#2563eb"))
            .setAutoCancel(true).setShowWhen(true).setWhen(System.currentTimeMillis()).setContentIntent(open);
    }

    /** แตะ = เปิดห้อง ทางเดียวกับแจ้งเตือนของ Firebase (MainActivity.openNotificationTarget · ปลั๊กอิน onNewIntent) */
    private static Intent openIntent(Context ctx, Bundle d, String messageId) {
        Intent i = new Intent(ctx, MainActivity.class).setAction(Intent.ACTION_MAIN).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        i.putExtra("google.message_id", messageId == null || messageId.isEmpty() ? "chat" : messageId);
        for (String k : new String[] { "url", "tag", "nid", "kind" }) i.putExtra(k, d.getString(k, ""));
        return i;
    }

    private static PendingIntent action(Context ctx, Bundle d, String name, boolean typed) {
        Intent i = new Intent(ctx, ChatActionReceiver.class).setAction(name).addFlags(Intent.FLAG_RECEIVER_FOREGROUND);
        for (String k : KEYS) i.putExtra(k, d.getString(k, ""));
        // ช่องพิมพ์ตอบต้องให้ระบบเติมข้อความลงใน intent ได้ (MUTABLE) — intent ระบุคลาสของแอปเราเอง แอปอื่นเปลี่ยนปลายทางไม่ได้
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (!typed ? PendingIntent.FLAG_IMMUTABLE : Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0);
        return PendingIntent.getBroadcast(ctx, request(d, name), i, flags);
    }

    private static int request(Bundle d, String kind) {
        return (kind + "|" + d.getString("tag", "")).hashCode();
    }

    /** ห้อง = บทสนทนา 1 อันของระบบ · ไม่ขึ้นในเมนูกดค้างที่ไอคอนแอป */
    private static String shortcut(Context ctx, Bundle d, IconCompat icon, Person sender) {
        String id = d.getString("tag", "");
        String title = d.getString("title", "");
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R || id.isEmpty() || title.isEmpty()) return null;
        try {
            ShortcutManagerCompat.pushDynamicShortcut(ctx, new ShortcutInfoCompat.Builder(ctx, id)
                .setShortLabel(title).setLongLabel(title).setIcon(icon).setPerson(sender).setLongLived(true)
                .setExcludedFromSurfaces(ShortcutInfoCompat.SURFACE_LAUNCHER)
                .setIntent(openIntent(ctx, d, "chat")).build());
            return id;
        } catch (RuntimeException e) {
            return null; // เครื่องจำกัดจำนวน — แจ้งเตือนยังขึ้นตามปกติ
        }
    }

    private static NotificationCompat.MessagingStyle current(Context ctx, String tag) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return null;
        NotificationManager m = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        try {
            for (StatusBarNotification s : m.getActiveNotifications()) {
                if (tag.equals(s.getTag())) return NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(s.getNotification());
            }
        } catch (RuntimeException ignored) { /* อ่านของเดิมไม่ได้ = เริ่มใหม่ */ }
        return null;
    }

    private static void post(Context ctx, String tag, Notification n) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && ActivityCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManagerCompat.from(ctx).notify(tag, ID, n);
    }

    private static int number(String s) {
        try { return Integer.parseInt(s); } catch (NumberFormatException e) { return 0; }
    }

    /** รูปคนส่ง (server ตัดเป็นวงกลมมาแล้ว) · ไม่มีรูปหรือโหลดไม่ทัน = วงกลมสีฟ้าอ่อนกับอักษรแรกของชื่อ เหมือนในแชท */
    private static Bitmap face(String url, String name) {
        if (url.startsWith("https://res.cloudinary.com/")) {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(3000);
                c.setReadTimeout(4000);
                try (InputStream in = c.getInputStream()) {
                    Bitmap b = BitmapFactory.decodeStream(in);
                    if (b != null) return b;
                }
            } catch (Exception ignored) { /* ใช้อักษรแรกแทน */ } finally {
                if (c != null) c.disconnect();
            }
        }
        int size = 192;
        Bitmap b = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(Color.parseColor("#dbeafe"));
        canvas.drawCircle(size / 2f, size / 2f, size / 2f, p);
        p.setColor(Color.parseColor("#2563eb"));
        p.setTextSize(size * 0.46f);
        p.setTextAlign(Paint.Align.CENTER);
        String letter = initial(name);
        canvas.drawText(letter, size / 2f, size / 2f - (p.descent() + p.ascent()) / 2f, p);
        return b;
    }

    /** "เสกสรร" → "ส" (ข้ามสระหน้า) */
    private static String initial(String name) {
        for (int i = 0; i < name.length(); i++) {
            char ch = name.charAt(i);
            if (Character.isLetter(ch) && (ch < 'เ' || ch > 'ไ')) return String.valueOf(ch).toUpperCase();
        }
        return "T";
    }
}
