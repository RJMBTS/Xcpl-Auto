const fetch = require("node-fetch");

module.exports = async (req, res) => {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  // When user submits form → generate M3U
  if (req.method === "POST") {
    const { server_url, username, password, group } = req.body;

    const apiURL = `${server_url}/player_api.php?username=${username}&password=${password}`;

    let data;
    try {
      const r = await fetch(apiURL);
      data = await r.json();
    } catch (err) {
      return res.status(500).send("API Error: Cannot reach Xtream server.");
    }

    // collect all streams
    const allStreams = [
      ...(data.live_streams || []),
      ...(data.movie_streams || []),
      ...(data.series || [])
    ];

    // filter by group
    const filtered = allStreams.filter(s => s.category_name === group);

    // build m3u file
    let m3u = "#EXTM3U\n\n";
    filtered.forEach(ch => {
      const streamURL = `${server_url}/${ch.stream_type === "movie" ? "movie" : "live"}/${username}/${password}/${ch.stream_id}.m3u8`;

      m3u += `#EXTINF:-1 tvg-id="${ch.stream_id}" tvg-logo="${ch.stream_icon}" group-title="${group}",${ch.name}\n`;
      m3u += `${streamURL}\n\n`;
    });

    // send as downloadable file
    res.setHeader("Content-Type", "audio/x-mpegurl");
    res.setHeader("Content-Disposition", `attachment; filename="${group}.m3u"`);

    return res.status(200).send(m3u);
  }

  // Main UI (HTML)
  const html = `
  <!DOCTYPE html>
  <html>
  <head>
    <title>Auto Xtream → M3U Generator</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
  </head>

  <body style="font-family: Arial; padding: 20px; background: #f0f0f0;">
    <div style="max-width: 500px; margin: auto; background:#fff; padding: 25px; border-radius: 10px;">
      <h2>🎬 Auto Xtream → M3U Generator</h2>

      <p>Enter your Xtream login — groups will load automatically.</p>

      <form id="xtreamForm" method="POST" action="" style="margin-top:20px;">

        <label>Server URL:</label>
        <input type="url" name="server_url" required placeholder="http://example.com:8080"
               style="width:100%; padding:10px; margin-bottom:10px;">

        <label>Username:</label>
        <input type="text" name="username" required
               style="width:100%; padding:10px; margin-bottom:10px;">

        <label>Password:</label>
        <input type="password" name="password" required
               style="width:100%; padding:10px; margin-bottom:20px;">

        <button type="button" onclick="loadGroups()"
          style="width:100%; padding:12px; background:#28a745; color:white; border:none; margin-bottom:20px;">
          🔄 Load Groups
        </button>

        <label>Available Groups:</label>
        <select name="group" id="groupSelect" required style="width:100%; padding:10px;">
          <option value="">Load groups above first</option>
        </select>

        <button type="submit"
          style="width:100%; margin-top:20px; padding:12px; background:#007bff; color:white; border:none;">
          📥 Download M3U
        </button>
      </form>

      <div id="status" style="margin-top:20px; color:#333;"></div>
    </div>

    <script>
      async function loadGroups() {
        const status = document.getElementById("status");
        status.innerHTML = "⏳ Loading groups...";

        const url = document.querySelector("input[name='server_url']").value;
        const user = document.querySelector("input[name='username']").value;
        const pass = document.querySelector("input[name='password']").value;

        if (!url || !user || !pass) {
          status.innerHTML = "⚠ Enter Xtream details first.";
          return;
        }

        try {
          const apiURL = url + "/player_api.php?username=" + user + "&password=" + pass;
          const res = await fetch(apiURL);
          const data = await res.json();

          const all = [
            ...(data.live_streams || []),
            ...(data.movie_streams || []),
            ...(data.series || [])
          ];

          const groups = [...new Set(all.map(s => s.category_name))];

          const select = document.getElementById("groupSelect");
          select.innerHTML = '<option value="">Select group</option>';

          groups.forEach(g => {
            select.innerHTML += '<option value="' + g + '">' + g + '</option>';
          });

          status.innerHTML = "✅ Groups loaded!";
        } catch (e) {
          status.innerHTML = "❌ Failed to load groups.";
        }
      }
    </script>
  </body>
  </html>
  `;

  res.setHeader("Content-Type", "text/html");
  return res.status(200).send(html);
};
