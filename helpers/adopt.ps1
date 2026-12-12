# Reads another console process' screen text, window title and working directory.
# Input:  $env:NX_PID (target process id), $env:NX_OUT (result JSON path)
# Runs hidden from the Terminal app; detaches from its own console and attaches to the target's.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class NxAdopt {
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool FreeConsole();
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool AttachConsole(uint pid);
  [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
  static extern IntPtr CreateFileW(string name, uint access, uint share, IntPtr sa, uint disp, uint flags, IntPtr tmpl);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [StructLayout(LayoutKind.Sequential)] struct COORD { public short X; public short Y; }
  [StructLayout(LayoutKind.Sequential)] struct SMALL_RECT { public short L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct CSBI { public COORD Size; public COORD Cursor; public ushort Attr; public SMALL_RECT Win; public COORD Max; }
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool GetConsoleScreenBufferInfo(IntPtr h, out CSBI i);
  [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
  static extern bool ReadConsoleOutputCharacterW(IntPtr h, [Out] char[] buf, uint len, COORD c, out uint read);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern uint GetConsoleTitleW(StringBuilder sb, uint size);

  [StructLayout(LayoutKind.Sequential)] struct PBI { public IntPtr R1; public IntPtr Peb; public IntPtr R2a; public IntPtr R2b; public IntPtr Pid; public IntPtr R3; }
  [DllImport("ntdll.dll")] static extern int NtQueryInformationProcess(IntPtr h, int cls, ref PBI pbi, int len, out int ret);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
  [DllImport("kernel32.dll")] static extern bool ReadProcessMemory(IntPtr h, IntPtr addr, byte[] buf, IntPtr size, out IntPtr read);

  public static string Text(uint pid, out string title) {
    title = "";
    FreeConsole();
    if (!AttachConsole(pid)) return null;
    try {
      var t = new StringBuilder(1024);
      GetConsoleTitleW(t, 1024);
      title = t.ToString();
      IntPtr h = CreateFileW("CONOUT$", 0xC0000000, 3, IntPtr.Zero, 3, 0, IntPtr.Zero);
      if (h == new IntPtr(-1)) return null;
      try {
        CSBI i;
        if (!GetConsoleScreenBufferInfo(h, out i)) return null;
        int w = i.Size.X;
        int last = Math.Max((int)i.Cursor.Y, 0);
        var sb = new StringBuilder();
        var buf = new char[w];
        for (int y = 0; y <= last; y++) {
          uint r;
          var c = new COORD { X = 0, Y = (short)y };
          if (!ReadConsoleOutputCharacterW(h, buf, (uint)w, c, out r)) break;
          sb.Append(new string(buf, 0, (int)Math.Min(r, (uint)w)).TrimEnd());
          sb.Append('\n');
        }
        return sb.ToString();
      } finally { CloseHandle(h); }
    } finally { FreeConsole(); }
  }

  // process working directory from the PEB (64-bit processes)
  public static string Cwd(uint pid) {
    IntPtr h = OpenProcess(0x0410, false, pid);
    if (h == IntPtr.Zero) return null;
    try {
      var pbi = new PBI(); int ret;
      if (NtQueryInformationProcess(h, 0, ref pbi, Marshal.SizeOf(pbi), out ret) != 0) return null;
      byte[] b = new byte[8]; IntPtr rd;
      if (!ReadProcessMemory(h, IntPtr.Add(pbi.Peb, 0x20), b, (IntPtr)8, out rd)) return null;
      IntPtr pp = (IntPtr)BitConverter.ToInt64(b, 0);
      byte[] us = new byte[16];
      if (!ReadProcessMemory(h, IntPtr.Add(pp, 0x38), us, (IntPtr)16, out rd)) return null;
      int len = BitConverter.ToUInt16(us, 0);
      IntPtr sp = (IntPtr)BitConverter.ToInt64(us, 8);
      byte[] s = new byte[len];
      if (!ReadProcessMemory(h, sp, s, (IntPtr)len, out rd)) return null;
      return Encoding.Unicode.GetString(s);
    } finally { CloseHandle(h); }
  }
}
'@
$targetPid = [uint32]$env:NX_PID
$cwd = $null
try { $cwd = [NxAdopt]::Cwd($targetPid) } catch {}
$title = ''
$text = [NxAdopt]::Text($targetPid, [ref]$title)
@{ text = $text; title = $title; cwd = $cwd } | ConvertTo-Json -Compress | Set-Content -LiteralPath $env:NX_OUT -Encoding UTF8
