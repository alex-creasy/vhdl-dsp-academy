/* ============================================================
   WAVEFORM — VHDL & DSP Academy
   Single-file app logic. No build step, no server required.
   Progress is stored in localStorage (per-browser, on this machine).
   ============================================================ */

// ---------- SYLLABUS ----------
// state: 'built' (has real content), 'todo' (roadmap placeholder — ask Claude to build it)
const SYLLABUS = [
  { group: "FOUNDATIONS", items: [
    { id: "m01", title: "Entities, Architectures & Combinational Logic", state: "built" },
    { id: "m02", title: "Signals, Processes & Sequential Logic", state: "built" },
    { id: "m03", title: "Finite State Machines (Moore & Mealy)", state: "built" },
    { id: "m04", title: "Testbenches & Verification Fundamentals", state: "built" },
  ]},
  { group: "DSP CORE", items: [
    { id: "m05", title: "DSP Foundations & Fixed-Point Representation", state: "built" },
    { id: "m06", title: "MAC Units & Pipelining", state: "built" },
    { id: "m07", title: "FIR Filters", state: "built" },
    { id: "m08", title: "IIR Filters & Stability", state: "built" },
    { id: "m09", title: "CIC Filters (Decimation/Interpolation)", state: "built" },
    { id: "m10", title: "CORDIC & FFT Concepts", state: "built" },
  ]},
  { group: "SYSTEMS & INTEGRATION", items: [
    { id: "m11", title: "Clock Domain Crossing", state: "built" },
    { id: "m12", title: "AXI4-Stream Interfacing", state: "built" },
    { id: "m13", title: "Stimulus Generation & Signal Sources", state: "built" },
  ]},
  { group: "COMMUNICATIONS", items: [
    { id: "m14", title: "Digital Modulation (QPSK)", state: "built" },
  ]},
  { group: "CAPSTONE", items: [
    { id: "m15", title: "Resource-Shared, FSM-Controlled Filter", state: "built" },
  ]},
  { group: "EMBEDDED INTERFACES", items: [
    { id: "m16", title: "UART Communication", state: "built" },
    { id: "m17", title: "GPIO Interfacing", state: "built" },
    { id: "m18", title: "SPI Communication", state: "built" },
    { id: "m19", title: "I2C Communication", state: "built" },
    { id: "m20", title: "PWM Generation", state: "built" },
  ]},
  { group: "ROADMAP", items: [
    { id: "m21", title: "2D Convolution / Image Processing", state: "todo" },
  ]},
];

// ---------- PROGRESS ----------
const PROGRESS_KEY = "waveform_progress_v1";
function loadProgress() {
  try { return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {}; }
  catch (e) { return {}; }
}
function saveProgress(p) {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); }
  catch (e) { /* localStorage unavailable — progress just won't persist */ }
}
let progress = loadProgress(); // { m01: { theory:true, examples:true, coursework:false, quizScore: 4 } }

function moduleState(mod) {
  if (mod.state === "todo") return "low";
  const p = progress[mod.id];
  if (p && p.coursework && p.quizScore >= 4) return "high";
  if (p && (p.theory || p.examples)) return "progress";
  return "progress-available"; // built but untouched
}

// ---------- SYNTAX HIGHLIGHT (lightweight, VHDL-2008 keyword set) ----------
const VHDL_KEYWORDS = ["entity","architecture","is","begin","end","port","in","out","inout","signal","process",
  "if","then","else","elsif","case","when","others","and","or","not","xor","std_logic","std_logic_vector",
  "unsigned","signed","integer","natural","std_logic_1164","numeric_std","library","use","all","of","generic",
  "component","for","loop","report","severity","assert","note","warning","error","failure","wait","downto","to",
  "constant","variable","type","record","array","function","return","null","map","instance","label"];

function escapeHtml(s) {
  return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}
function highlightVHDL(code) {
  let escaped = escapeHtml(code);
  // comments first (line comments starting with --)
  escaped = escaped.replace(/(--.*)$/gm, '<span class="tok-com">$1</span>');
  // strings
  escaped = escaped.replace(/"([^"]*)"/g, '<span class="tok-str">"$1"</span>');
  // keywords (word boundaries, case-insensitive, skip inside spans by rough heuristic)
  const kwPattern = new RegExp("\\b(" + VHDL_KEYWORDS.join("|") + ")\\b", "gi");
  escaped = escaped.replace(kwPattern, (m) => {
    const lower = m.toLowerCase();
    const typeSet = ["std_logic","std_logic_vector","unsigned","signed","integer","natural"];
    const cls = typeSet.includes(lower) ? "tok-type" : "tok-kw";
    return `<span class="${cls}">${m}</span>`;
  });
  return escaped;
}
function codeBlock(filename, code) {
  const id = "code_" + Math.random().toString(36).slice(2, 9);
  return `<div class="code-block">
    <div class="code-block-header">
      <span>${filename}</span>
      <button class="code-block-copy" onclick="copyCode('${id}')">COPY</button>
    </div>
    <pre id="${id}" data-raw="${encodeURIComponent(code)}">${highlightVHDL(code)}</pre>
  </div>`;
}
function copyCode(id) {
  const el = document.getElementById(id);
  const raw = decodeURIComponent(el.getAttribute("data-raw"));
  navigator.clipboard.writeText(raw).catch(()=>{});
}

// Builds the xvhdl/xelab/xsim command sequence for a given exercise and
// copies it to the clipboard, so it can be pasted straight into a
// Vivado-environment cmd.exe window (settings64.bat already sourced).
const RUN_COMMANDS = {
  ex2_mux4to1: {
    files: [
      "modules\\01-combinational-logic\\examples\\ex2_mux4to1.vhd",
      "modules\\01-combinational-logic\\examples\\ex2_mux4to1_tb.vhd"
    ],
    top: "mux4to1_tb",
    snapshot: "mux4to1_sim"
  },
  coursework_m01: {
    files: [
      "modules\\01-combinational-logic\\coursework\\coursework_skeleton.vhd",
      "modules\\01-combinational-logic\\coursework\\coursework_tb.vhd"
    ],
    top: "ripple_adder4_tb",
    snapshot: "ripple_sim"
  },
  ex2_counter4bit: {
    files: [
      "modules\\02-sequential-logic\\examples\\ex2_counter4bit.vhd",
      "modules\\02-sequential-logic\\examples\\ex2_counter4bit_tb.vhd"
    ],
    top: "counter4bit_tb",
    snapshot: "counter4bit_sim"
  },
  coursework_m02: {
    files: [
      "modules\\02-sequential-logic\\coursework\\coursework_skeleton.vhd",
      "modules\\02-sequential-logic\\coursework\\coursework_tb.vhd"
    ],
    top: "universal_shift_reg4_tb",
    snapshot: "shiftreg_sim"
  },
  ex2_mealy_101: {
    files: [
      "modules\\03-finite-state-machines\\examples\\ex2_mealy_101_detector.vhd",
      "modules\\03-finite-state-machines\\examples\\ex2_mealy_101_detector_tb.vhd"
    ],
    top: "mealy_101_detector_tb",
    snapshot: "mealy_sim"
  },
  coursework_m03: {
    files: [
      "modules\\03-finite-state-machines\\coursework\\coursework_skeleton.vhd",
      "modules\\03-finite-state-machines\\coursework\\coursework_tb.vhd"
    ],
    top: "moore_101_detector_tb",
    snapshot: "moore_sim"
  },
  ex1_comparator_exhaustive: {
    files: [
      "modules\\04-testbenches-verification\\examples\\comparator2.vhd",
      "modules\\04-testbenches-verification\\examples\\ex1_comparator2_exhaustive_tb.vhd"
    ],
    top: "comparator2_exhaustive_tb",
    snapshot: "comp_exhaustive_sim"
  },
  ex2_comparator_function: {
    files: [
      "modules\\04-testbenches-verification\\examples\\comparator2.vhd",
      "modules\\04-testbenches-verification\\examples\\ex2_comparator2_function_tb.vhd"
    ],
    top: "comparator2_function_tb",
    snapshot: "comp_function_sim"
  },
  coursework_m04: {
    files: [
      "modules\\04-testbenches-verification\\coursework\\priority_encoder4.vhd",
      "modules\\04-testbenches-verification\\coursework\\coursework_tb_skeleton.vhd"
    ],
    top: "priority_encoder4_tb",
    snapshot: "priority_enc_sim"
  },
  ex2_fixed_mult_round: {
    files: [
      "modules\\05-fixed-point\\examples\\ex2_fixed_mult_round.vhd",
      "modules\\05-fixed-point\\examples\\ex2_fixed_mult_round_tb.vhd"
    ],
    top: "fixed_mult_round_tb",
    snapshot: "mult_round_sim"
  },
  coursework_m05: {
    files: [
      "modules\\05-fixed-point\\coursework\\coursework_skeleton.vhd",
      "modules\\05-fixed-point\\coursework\\coursework_tb.vhd"
    ],
    top: "fixed_add_saturate_tb",
    snapshot: "sat_add_sim"
  },
  ex2_mac_pipelined: {
    files: [
      "modules\\06-mac-pipelining\\examples\\ex2_mac_unit_pipelined.vhd",
      "modules\\06-mac-pipelining\\examples\\ex2_mac_unit_pipelined_tb.vhd"
    ],
    top: "mac_unit_pipelined_tb",
    snapshot: "mac_pipe_sim"
  },
  coursework_m06: {
    files: [
      "modules\\06-mac-pipelining\\coursework\\coursework_skeleton.vhd",
      "modules\\06-mac-pipelining\\coursework\\coursework_tb.vhd"
    ],
    top: "mac_pipelined_valid_tb",
    snapshot: "mac_valid_sim"
  },
  ex2_fir_generic: {
    files: [
      "modules\\07-fir-filters\\examples\\ex2_fir_generic.vhd",
      "modules\\07-fir-filters\\examples\\ex2_fir_generic_tb.vhd"
    ],
    top: "fir_generic_tb",
    snapshot: "fir_generic_sim"
  },
  coursework_m07: {
    files: [
      "modules\\07-fir-filters\\coursework\\coursework_skeleton.vhd",
      "modules\\07-fir-filters\\coursework\\coursework_tb.vhd"
    ],
    top: "fir5_triangular_tb",
    snapshot: "fir5_sim"
  },
  ex1_iir_leaky: {
    files: [
      "modules\\08-iir-filters\\examples\\ex1_iir_leaky_integrator.vhd",
      "modules\\08-iir-filters\\examples\\ex1_iir_leaky_integrator_tb.vhd"
    ],
    top: "iir_leaky_integrator_tb",
    snapshot: "leaky_sim"
  },
  ex2_iir_unstable: {
    files: [
      "modules\\08-iir-filters\\examples\\ex2_iir_unstable_accumulator.vhd",
      "modules\\08-iir-filters\\examples\\ex2_iir_unstable_accumulator_tb.vhd"
    ],
    top: "iir_unstable_accumulator_tb",
    snapshot: "unstable_sim"
  },
  coursework_m08: {
    files: [
      "modules\\08-iir-filters\\coursework\\coursework_skeleton.vhd",
      "modules\\08-iir-filters\\coursework\\coursework_tb.vhd"
    ],
    top: "iir_accum_saturate_tb",
    snapshot: "iir_sat_sim"
  },
  coursework_m09: {
    files: [
      "modules\\09-cic-filters\\coursework\\coursework_skeleton.vhd",
      "modules\\09-cic-filters\\coursework\\coursework_tb.vhd"
    ],
    top: "cic_decimator_tb",
    snapshot: "cic_sim"
  },
  ex1_cordic_stage: {
    files: [
      "modules\\10-cordic-fft\\examples\\ex1_cordic_stage.vhd",
      "modules\\10-cordic-fft\\examples\\ex1_cordic_stage_tb.vhd"
    ],
    top: "cordic_stage_tb",
    snapshot: "cordic1_sim"
  },
  ex2_cordic_2stage: {
    files: [
      "modules\\10-cordic-fft\\examples\\ex1_cordic_stage.vhd",
      "modules\\10-cordic-fft\\examples\\ex2_cordic_2stage.vhd",
      "modules\\10-cordic-fft\\examples\\ex2_cordic_2stage_tb.vhd"
    ],
    top: "cordic_2stage_tb",
    snapshot: "cordic2_sim"
  },
  coursework_m10: {
    files: [
      "modules\\10-cordic-fft\\examples\\ex1_cordic_stage.vhd",
      "modules\\10-cordic-fft\\coursework\\coursework_skeleton.vhd",
      "modules\\10-cordic-fft\\coursework\\coursework_tb.vhd"
    ],
    top: "cordic_3stage_tb",
    snapshot: "cordic3_sim"
  },
  ex1_sync_2ff: {
    files: [
      "modules\\11-clock-domain-crossing\\examples\\ex1_sync_2ff.vhd",
      "modules\\11-clock-domain-crossing\\examples\\ex1_sync_2ff_tb.vhd"
    ],
    top: "sync_2ff_tb",
    snapshot: "sync2ff_sim"
  },
  ex2_pulse_sync: {
    files: [
      "modules\\11-clock-domain-crossing\\examples\\ex2_pulse_sync.vhd",
      "modules\\11-clock-domain-crossing\\examples\\ex2_pulse_sync_tb.vhd"
    ],
    top: "pulse_sync_tb",
    snapshot: "pulsesync_sim"
  },
  coursework_m11: {
    files: [
      "modules\\11-clock-domain-crossing\\examples\\ex1_sync_2ff.vhd",
      "modules\\11-clock-domain-crossing\\coursework\\coursework_skeleton.vhd",
      "modules\\11-clock-domain-crossing\\coursework\\coursework_tb.vhd"
    ],
    top: "req_ack_handshake_tb",
    snapshot: "reqack_sim"
  },
  ex1_axis_source: {
    files: [
      "modules\\12-axi4-stream\\examples\\ex1_axis_counter_source.vhd",
      "modules\\12-axi4-stream\\examples\\ex1_axis_counter_source_tb.vhd"
    ],
    top: "axis_counter_source_tb",
    snapshot: "axis_source_sim"
  },
  coursework_m12: {
    files: [
      "modules\\12-axi4-stream\\examples\\ex1_axis_counter_source.vhd",
      "modules\\12-axi4-stream\\examples\\ex2_axis_sink_accumulate.vhd",
      "modules\\12-axi4-stream\\coursework\\coursework_skeleton.vhd",
      "modules\\12-axi4-stream\\coursework\\coursework_tb.vhd"
    ],
    top: "axis_pipeline_coursework_tb",
    snapshot: "axis_pipeline_sim"
  },
  ex1_dds_sine: {
    files: [
      "modules\\13-stimulus-generation\\examples\\ex1_dds_sine_gen.vhd",
      "modules\\13-stimulus-generation\\examples\\ex1_dds_sine_gen_tb.vhd"
    ],
    top: "dds_sine_gen_tb",
    snapshot: "dds_sim"
  },
  ex2_lfsr4: {
    files: [
      "modules\\13-stimulus-generation\\examples\\ex2_lfsr4.vhd",
      "modules\\13-stimulus-generation\\examples\\ex2_lfsr4_tb.vhd"
    ],
    top: "lfsr4_tb",
    snapshot: "lfsr_sim"
  },
  coursework_m13: {
    files: [
      "modules\\13-stimulus-generation\\examples\\ex1_dds_sine_gen.vhd",
      "modules\\13-stimulus-generation\\examples\\ex2_lfsr4.vhd",
      "modules\\13-stimulus-generation\\coursework\\coursework_skeleton.vhd",
      "modules\\13-stimulus-generation\\coursework\\coursework_tb.vhd"
    ],
    top: "noisy_sine_gen_tb",
    snapshot: "noisy_sine_sim"
  },
  ex1_qpsk_mapper: {
    files: [
      "modules\\14-qpsk-modulation\\examples\\ex1_qpsk_symbol_mapper.vhd",
      "modules\\14-qpsk-modulation\\examples\\ex1_qpsk_symbol_mapper_tb.vhd"
    ],
    top: "qpsk_symbol_mapper_tb",
    snapshot: "qpsk_mapper_sim"
  },
  ex2_iq_pulse_shape: {
    files: [
      "modules\\07-fir-filters\\examples\\ex2_fir_generic.vhd",
      "modules\\14-qpsk-modulation\\examples\\ex2_iq_pulse_shape_tb.vhd"
    ],
    top: "iq_pulse_shape_tb",
    snapshot: "iq_shape_sim"
  },
  coursework_m14: {
    files: [
      "modules\\14-qpsk-modulation\\examples\\ex1_qpsk_symbol_mapper.vhd",
      "modules\\07-fir-filters\\examples\\ex2_fir_generic.vhd",
      "modules\\14-qpsk-modulation\\coursework\\coursework_skeleton.vhd",
      "modules\\14-qpsk-modulation\\coursework\\coursework_tb.vhd"
    ],
    top: "qpsk_baseband_tb",
    snapshot: "qpsk_baseband_sim"
  },
  ex1_shared_mult: {
    files: [
      "modules\\15-resource-shared-filter\\examples\\ex1_shared_multiplier.vhd",
      "modules\\15-resource-shared-filter\\examples\\ex1_shared_multiplier_tb.vhd"
    ],
    top: "shared_multiplier_tb",
    snapshot: "shared_mult_sim"
  },
  ex2_step_sequencer: {
    files: [
      "modules\\15-resource-shared-filter\\examples\\ex2_step_sequencer.vhd",
      "modules\\15-resource-shared-filter\\examples\\ex2_step_sequencer_tb.vhd"
    ],
    top: "step_sequencer_tb",
    snapshot: "sequencer_sim"
  },
  coursework_m15: {
    files: [
      "modules\\15-resource-shared-filter\\coursework\\coursework_skeleton.vhd",
      "modules\\15-resource-shared-filter\\coursework\\coursework_tb.vhd"
    ],
    top: "fsm_shared_mac_filter_tb",
    snapshot: "shared_filter_sim"
  },
  ex1_uart_tx: {
    files: [
      "modules\\16-uart-communication\\examples\\ex1_uart_tx.vhd",
      "modules\\16-uart-communication\\examples\\ex1_uart_tx_tb.vhd"
    ],
    top: "uart_tx_tb",
    snapshot: "uart_tx_sim"
  },
  ex2_uart_rx: {
    files: [
      "modules\\16-uart-communication\\examples\\ex2_uart_rx.vhd",
      "modules\\16-uart-communication\\examples\\ex2_uart_rx_tb.vhd"
    ],
    top: "uart_rx_tb",
    snapshot: "uart_rx_sim"
  },
  coursework_m16: {
    files: [
      "modules\\16-uart-communication\\examples\\ex1_uart_tx.vhd",
      "modules\\16-uart-communication\\examples\\ex2_uart_rx.vhd",
      "modules\\16-uart-communication\\coursework\\coursework_skeleton.vhd",
      "modules\\16-uart-communication\\coursework\\coursework_tb.vhd"
    ],
    top: "uart_loopback_coursework_tb",
    snapshot: "uart_loopback_sim"
  },
  ex1_gpio_port: {
    files: [
      "modules\\17-gpio-interfacing\\examples\\ex1_gpio_port.vhd",
      "modules\\17-gpio-interfacing\\examples\\ex1_gpio_port_tb.vhd"
    ],
    top: "gpio_port_tb",
    snapshot: "gpio_port_sim"
  },
  ex2_debounce: {
    files: [
      "modules\\17-gpio-interfacing\\examples\\ex2_debounce.vhd",
      "modules\\17-gpio-interfacing\\examples\\ex2_debounce_tb.vhd"
    ],
    top: "debounce_tb",
    snapshot: "debounce_sim"
  },
  coursework_m17: {
    files: [
      "modules\\17-gpio-interfacing\\examples\\ex2_debounce.vhd",
      "modules\\17-gpio-interfacing\\coursework\\coursework_skeleton.vhd",
      "modules\\17-gpio-interfacing\\coursework\\coursework_tb.vhd"
    ],
    top: "button_toggle_coursework_tb",
    snapshot: "button_toggle_sim"
  },
  ex1_spi_master: {
    files: [
      "modules\\18-spi-communication\\examples\\ex1_spi_master.vhd",
      "modules\\18-spi-communication\\examples\\ex1_spi_master_tb.vhd"
    ],
    top: "spi_master_tb",
    snapshot: "spi_master_sim"
  },
  ex2_spi_slave_loopback: {
    files: [
      "modules\\18-spi-communication\\examples\\ex2_spi_slave_loopback.vhd",
      "modules\\18-spi-communication\\examples\\ex2_spi_slave_loopback_tb.vhd"
    ],
    top: "spi_slave_loopback_tb",
    snapshot: "spi_slave_sim"
  },
  coursework_m18: {
    files: [
      "modules\\18-spi-communication\\examples\\ex1_spi_master.vhd",
      "modules\\18-spi-communication\\examples\\ex2_spi_slave_loopback.vhd",
      "modules\\18-spi-communication\\coursework\\coursework_skeleton.vhd",
      "modules\\18-spi-communication\\coursework\\coursework_tb.vhd"
    ],
    top: "spi_loopback_coursework_tb",
    snapshot: "spi_loopback_sim"
  },
  ex1_i2c_start_stop_gen: {
    files: [
      "modules\\19-i2c-communication\\examples\\ex1_i2c_start_stop_gen.vhd",
      "modules\\19-i2c-communication\\examples\\ex1_i2c_start_stop_gen_tb.vhd"
    ],
    top: "i2c_start_stop_gen_tb",
    snapshot: "i2c_ss_sim"
  },
  ex2_i2c_byte_shift: {
    files: [
      "modules\\19-i2c-communication\\examples\\ex2_i2c_byte_shift.vhd",
      "modules\\19-i2c-communication\\examples\\ex2_i2c_byte_shift_tb.vhd"
    ],
    top: "i2c_byte_shift_tb",
    snapshot: "i2c_byte_sim"
  },
  coursework_m19: {
    files: [
      "modules\\19-i2c-communication\\examples\\ex1_i2c_start_stop_gen.vhd",
      "modules\\19-i2c-communication\\examples\\ex2_i2c_byte_shift.vhd",
      "modules\\19-i2c-communication\\coursework\\coursework_skeleton.vhd",
      "modules\\19-i2c-communication\\coursework\\coursework_tb.vhd"
    ],
    top: "i2c_transaction_coursework_tb",
    snapshot: "i2c_transaction_sim"
  },
  ex1_pwm_basic: {
    files: [
      "modules\\20-pwm-generation\\examples\\ex1_pwm_basic.vhd",
      "modules\\20-pwm-generation\\examples\\ex1_pwm_basic_tb.vhd"
    ],
    top: "pwm_basic_tb",
    snapshot: "pwm_basic_sim"
  },
  ex2_pwm_glitchless: {
    files: [
      "modules\\20-pwm-generation\\examples\\ex2_pwm_glitchless.vhd",
      "modules\\20-pwm-generation\\examples\\ex2_pwm_glitchless_tb.vhd"
    ],
    top: "pwm_glitchless_tb",
    snapshot: "pwm_glitchless_sim"
  },
  coursework_m20: {
    files: [
      "modules\\20-pwm-generation\\examples\\ex2_pwm_glitchless.vhd",
      "modules\\20-pwm-generation\\coursework\\coursework_skeleton.vhd",
      "modules\\20-pwm-generation\\coursework\\coursework_tb.vhd"
    ],
    top: "pwm_breathe_coursework_tb",
    snapshot: "pwm_breathe_sim"
  }
};

function buildRunCommands(key, gui) {
  const cfg = RUN_COMMANDS[key];
  if (!cfg) return "";
  const lines = cfg.files.map(f => `xvhdl --2008 ${f}`);
  lines.push(`xelab --debug typical ${cfg.top} -s ${cfg.snapshot}`);
  lines.push(`xsim ${cfg.snapshot} ${gui ? "-gui" : "-runall"}`);
  return lines.join("\r\n");
}

function copyRunCommands(key, gui, btnEl) {
  const text = buildRunCommands(key, gui);
  navigator.clipboard.writeText(text).then(() => {
    if (btnEl) {
      const original = btnEl.textContent;
      btnEl.textContent = "COPIED ✓";
      setTimeout(() => { btnEl.textContent = original; }, 1500);
    }
  }).catch(() => {
    if (btnEl) btnEl.textContent = "COPY FAILED — select text manually";
  });
}

/* ---------- LOCAL HELPER (tools/waveform_server.py) ----------
   A page opened via file:// can't launch Vivado — browsers block that
   outright. When the app is instead served by the local helper, it CAN:
   the helper exposes /api/run, so every exercise gets a real RUN button
   with the xsim transcript streamed back into the page.

   Everything below degrades quietly: with no helper, the copy-to-clipboard
   buttons behave exactly as they always did. */

let helperState = { checked: false, available: false, vivado: false };

function helperProbe() {
  // file:// has no origin to fetch from — don't even try.
  if (location.protocol === "file:") {
    helperState = { checked: true, available: false, vivado: false };
    return Promise.resolve(helperState);
  }
  return fetch("/api/ping", { cache: "no-store" })
    .then(r => r.ok ? r.json() : Promise.reject())
    .then(j => {
      helperState = { checked: true, available: true, vivado: !!j.vivado };
      return helperState;
    })
    .catch(() => {
      helperState = { checked: true, available: false, vivado: false };
      return helperState;
    });
}

function runSimulation(key, gui, btnEl) {
  const box = document.getElementById("simout_" + key);
  if (!box) return;
  const original = btnEl ? btnEl.textContent : "";
  if (btnEl) { btnEl.disabled = true; btnEl.textContent = gui ? "OPENING…" : "RUNNING…"; }
  box.hidden = false;
  box.className = "sim-out running";
  box.innerHTML = `<div class="sim-status">Compiling and simulating…${gui ? " The waveform viewer will open in a separate window." : ""}</div>`;

  fetch("/api/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key: key, gui: !!gui }),
  })
    .then(r => r.json())
    .then(res => {
      if (btnEl) { btnEl.disabled = false; btnEl.textContent = original; }
      if (res.error) {
        box.className = "sim-out error";
        box.innerHTML = `<div class="sim-status">${res.error}</div>`;
        return;
      }
      const verdictText = {
        pass: "PASSED", fail: "FAILED", error: "COULD NOT RUN", unknown: "FINISHED",
      }[res.verdict] || "FINISHED";
      box.className = "sim-out " + res.verdict;
      const counts = (res.passes || res.fails)
        ? ` &middot; ${res.passes} pass${res.passes === 1 ? "" : "es"}${res.fails ? `, ${res.fails} fail${res.fails === 1 ? "" : "s"}` : ""}`
        : "";
      box.innerHTML =
        `<div class="sim-status">
           <span class="sim-verdict">${verdictText}</span>
           <span class="sim-meta">${res.top ? res.top + " &middot; " : ""}${res.seconds}s${counts}</span>
           <button class="code-block-copy sim-hide" onclick="document.getElementById('simout_${key}').hidden=true">HIDE</button>
         </div>
         <pre class="sim-transcript">${highlightTranscript(res.transcript || "")}</pre>`;
    })
    .catch(e => {
      if (btnEl) { btnEl.disabled = false; btnEl.textContent = original; }
      box.className = "sim-out error";
      box.innerHTML = `<div class="sim-status">Couldn't reach the local helper. Is the window running start_waveform.bat still open?</div>`;
    });
}

function highlightTranscript(text) {
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return escaped.split("\n").map(line => {
    if (/ALL TESTS PASSED/.test(line)) return `<span class="t-allpass">${line}</span>`;
    if (/\bPASS\b/.test(line)) return `<span class="t-pass">${line}</span>`;
    if (/\bFAIL|\bERROR|\bFatal|\bError\b/.test(line)) return `<span class="t-fail">${line}</span>`;
    if (/^\s*(Compiling|Built|Vivado|INFO)/.test(line)) return `<span class="t-info">${line}</span>`;
    return line;
  }).join("\n");
}

function runCommandsWidget(key, label) {
  return `<div class="run-widget" data-run-key="${key}">
    <div class="file-ref" style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:0;">
      <span class="run-widget-label">${label}</span>
      <span class="run-widget-btns" style="display:flex; gap:8px; flex-wrap:wrap;">
        <button class="code-block-copy" onclick="copyRunCommands('${key}', false, this)">COPY RUN COMMANDS</button>
        <button class="code-block-copy" onclick="copyRunCommands('${key}', true, this)">COPY (GUI/WAVEFORM)</button>
      </span>
    </div>
    <div class="sim-out" id="simout_${key}" hidden></div>
  </div>`;
}

/* Upgrade every run widget in `root` with real RUN buttons, once we know
   the helper is up. Called after each panel render. */
function applyHelperUI(root) {
  const scope = root || document;
  scope.querySelectorAll(".run-widget").forEach(w => {
    const key = w.dataset.runKey;
    const btns = w.querySelector(".run-widget-btns");
    const label = w.querySelector(".run-widget-label");
    if (!btns || w.dataset.helperApplied === "1") return;

    if (helperState.available) {
      w.dataset.helperApplied = "1";
      const runBtn = document.createElement("button");
      runBtn.className = "btn-run";
      runBtn.textContent = "▶ RUN SIMULATION";
      runBtn.onclick = () => runSimulation(key, false, runBtn);
      const guiBtn = document.createElement("button");
      guiBtn.className = "btn-run secondary";
      guiBtn.textContent = "▶ RUN + WAVEFORM";
      guiBtn.onclick = () => runSimulation(key, true, guiBtn);
      btns.prepend(guiBtn);
      btns.prepend(runBtn);
      if (label) {
        label.innerHTML = helperState.vivado
          ? `Run this directly — the helper will compile and simulate it for you.`
          : `Helper is running, but it couldn't find Vivado. Press RUN for setup instructions.`;
      }
    } else if (label && location.protocol === "file:") {
      label.innerHTML = `${label.textContent} &mdash; <span class="run-hint">for one-click running, close this and double-click <code>start_waveform.bat</code> instead.</span>`;
      w.dataset.helperApplied = "1";
    }
  });
}

// ---------- MODULE 1 CONTENT ----------
const M01 = {
  id: "m01",
  index: "M01",
  title: "Entities, Architectures & Combinational Logic",
  tagline: "The two building blocks every VHDL design is made of — plus your first real coursework.",

  theoryHTML: `
    <div class="callout foundation">
      <span class="callout-label">NEW TO HARDWARE DESCRIPTION LANGUAGES? START HERE</span>
      If you've written software before but never VHDL, the single most important thing to unlearn is that code
      runs top-to-bottom. VHDL doesn't describe a sequence of instructions a processor executes one at a time — it
      describes a piece of <strong>physical circuitry</strong> that all exists and operates <strong>at the same
      time</strong>, permanently, the instant power is applied. When you write <code>y &lt;= a and b;</code>,
      you're not telling a machine to "compute this now" — you're describing an AND gate that is physically wired
      up and will continuously, forever, output the AND of whatever's on its two input wires. There's no "before"
      or "after" between two such statements unless you explicitly build that ordering out of registers (Module 2).
      Keep that image — real wires, real gates, all active simultaneously — in mind through everything below.
    </div>

    <h2>1.1 — Two halves of every design unit</h2>
    <p>Every piece of VHDL you write splits into two parts. The <strong>entity</strong> is the black-box interface —
    what pins go in, what pins come out, nothing about behaviour. The <strong>architecture</strong> is the implementation
    bound to that entity — what actually happens electrically. You'll recognise this immediately from Vivado: it's the
    same split you see between a block's symbol in the schematic view and its RTL underneath.</p>

    ${codeBlock("and_gate.vhd", `library ieee;
use ieee.std_logic_1164.all;

entity and_gate is
    port (
        a : in  std_logic;
        b : in  std_logic;
        y : out std_logic
    );
end entity and_gate;

architecture dataflow of and_gate is
begin
    y <= a and b;
end architecture dataflow;`)}

    ${viz("gate", { op: "and" }, {
      title: "INTERACTIVE — AN AND GATE IS ALWAYS ON",
      caption: "Toggle a and b. The output doesn't wait to be 'called' — it follows its inputs continuously, the way real wired-up silicon does. That's what a concurrent signal assignment describes."
    })}

    <p>Note the <code>library ieee; use ieee.std_logic_1164.all;</code> pair at the top — almost every file you write
    will start with this. It brings in <code>std_logic</code>, the 9-value logic type ('0','1','Z','X','U'...) that
    VHDL uses instead of a plain bit, which matters once you start simulating undriven or contended signals.</p>

    <div class="callout foundation">
      <span class="callout-label">WHY 9 VALUES, NOT JUST 0 AND 1?</span>
      A plain <code>bit</code> type (also built into VHDL) only has '0' and '1' — fine for abstract logic, but real
      wires can be in other states too: <code>'Z'</code> (high-impedance — disconnected, as with a tristate bus),
      <code>'U'</code> (uninitialized — a simulator's honest "nothing has driven this yet"), <code>'X'</code>
      (unknown/contended — two things fighting to drive the same wire to different values), plus a few weaker
      "signal strength" variants you'll rarely touch directly. Seeing <code>'U'</code> or <code>'X'</code> in a
      waveform during simulation isn't decoration — it's the simulator telling you something concrete is wrong or
      not yet set up, and it's worth treating as seriously as an actual error.
    </div>

    <h2>1.2 — Port modes</h2>
    <p>Ports are declared with a direction: <code>in</code>, <code>out</code>, or <code>inout</code>. Unlike a plain
    software function signature, direction is enforced by the simulator and synthesis tool — you cannot read an
    <code>out</code> port back inside the architecture in VHDL-93/2002 (VHDL-2008 relaxes this with <code>out</code>
    ports being readable, which is one of several reasons we're targeting 2008).</p>

    <div class="callout">
      <span class="callout-label">VIVADO CONNECTION</span>
      When you create a Vivado project and add this file as a design source, the entity's ports are exactly what
      shows up as pins on the block symbol in the Schematic view, and what you'd map to a package pin in the
      constraints file (.xdc) if this were going to real hardware.
    </div>

    <h2>1.3 — Concurrent statements: order doesn't matter</h2>
    <p>The line <code>y &lt;= a and b;</code> is a <strong>concurrent signal assignment</strong>. This is the single
    biggest mental shift from software: statements inside an architecture (outside a process) all execute
    <strong>simultaneously and continuously</strong>, not top-to-bottom. If you wrote two such statements, both would
    be "always on" hardware, re-evaluating any time an input changes — there's no sequencing between them. Sequencing
    only exists inside a <code>process</code>, which we'll get to in Module 2.</p>

    <h2>1.4 — Behavioural style: process + case</h2>
    <p>For anything beyond a one-line boolean expression, you'll usually reach for a <code>process</code> with a
    <code>case</code> statement instead of a long chain of <code>when...else</code>. Here's a 4-to-1 multiplexer:</p>

    ${codeBlock("mux4to1.vhd", `library ieee;
use ieee.std_logic_1164.all;

entity mux4to1 is
    port (
        sel : in  std_logic_vector(1 downto 0);
        d0, d1, d2, d3 : in  std_logic;
        y   : out std_logic
    );
end entity mux4to1;

architecture behavioural of mux4to1 is
begin
    process (sel, d0, d1, d2, d3)
    begin
        case sel is
            when "00"   => y <= d0;
            when "01"   => y <= d1;
            when "10"   => y <= d2;
            when others => y <= d3;
        end case;
    end process;
end architecture behavioural;`)}

    ${viz("mux4", {}, {
      title: "INTERACTIVE — 4-TO-1 MULTIPLEXER",
      caption: "Move sel and watch which input gets routed through. All four inputs are permanently wired in and present at once; sel only decides which one reaches the output."
    })}

    <div class="callout warn">
      <span class="callout-label">COMMON TRAP</span>
      The process <strong>sensitivity list</strong> — <code>(sel, d0, d1, d2, d3)</code> — must list every signal
      read inside the process. Miss one and your RTL simulation can disagree with what actually gets synthesized
      (a classic source of "works in sim, wrong on hardware" bugs). VHDL-2008's <code>process(all)</code> avoids this
      by auto-inferring the list — worth using once you're comfortable, but write it out by hand for now so the habit
      of thinking about sensitivity sticks.
    </div>

    <p>There's a second, purely dataflow way to write the exact same mux, worth seeing even this early — a chain of
    <code>when...else</code>:</p>
    ${codeBlock("mux4to1_altstyle.vhd", `y <= d0 when sel = "00" else
     d1 when sel = "01" else
     d2 when sel = "10" else
     d3;`)}
    <p>Functionally identical to the process+case version above — same hardware, no sensitivity list to get wrong
    (concurrent statements always "see" every signal on their right-hand side automatically). For a simple mux
    either style is fine and mostly a matter of taste; the process+case style becomes necessary once you need
    genuine sequencing or memory (Module 2), so it's worth being comfortable with both from the start.</p>

    <h2>1.5 — std_logic vs std_logic_vector</h2>
    <p><code>std_logic</code> is a single wire. <code>std_logic_vector</code> is a bus — an array of them, indexed
    either <code>(3 downto 0)</code> (MSB-first, the near-universal convention you'll also see as the default in
    Vivado's own IP) or <code>(0 to 3)</code> (LSB-first, rare, usually avoid it). It is <strong>not</strong> a
    numeric type — you can't directly add two <code>std_logic_vector</code>s. That needs the <code>numeric_std</code>
    library and a cast to <code>unsigned</code> or <code>signed</code>, which is where Module 5 (fixed-point) starts.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — FOR THOSE WHO'VE WRITTEN SOME VHDL OR VERILOG BEFORE</span>
      <p style="margin-bottom:10px;">A few things worth knowing if this isn't your first exposure to an HDL:</p>
      <p style="margin-bottom:10px;"><strong>Strong typing is deliberate, not incidental.</strong> If you've touched
      Verilog, its 2-state/4-state <code>wire</code>/<code>reg</code> types are far looser than VHDL's — VHDL won't
      silently let you assign an <code>integer</code> to a <code>std_logic_vector</code> or mix bus widths without
      an explicit conversion. This catches real bugs at compile time that Verilog would let through to simulation
      (or synthesis) before surfacing. It's more typing up front in exchange for a class of errors simply not
      being possible.</p>
      <p style="margin-bottom:10px;"><strong>Delta cycles.</strong> VHDL's simulation model doesn't just advance in
      real time steps — within a single simulated instant, signal updates propagate through zero-time
      <strong>delta cycles</strong>: every process that's triggered runs once, schedules its signal updates, then
      the simulator advances one delta and re-evaluates anything now sensitive to those new values, repeating until
      nothing changes, all before time itself moves forward. This is why a chain of concurrent assignments (like
      Module 3's Moore output depending on <code>state</code>, which depends on a register) "settles" correctly within one
      clock edge's evaluation — and it's the underlying reason a signal's new value is never visible until the
      process that set it suspends (Module 2's core lesson) — that visibility genuinely waits for the next delta,
      not just "later in the code."</p>
      <p style="margin-bottom:0;"><strong>Synthesizable vs simulation-only constructs.</strong> Not everything legal
      VHDL is synthesizable into real hardware. <code>wait for 10 ns;</code> (used constantly in this course's
      testbenches) has no hardware meaning — a real circuit has no notion of an absolute time delay, only clock
      edges — which is exactly why it only appears in testbenches, never in the RTL files a synthesis tool would
      actually build. Keeping a clear mental boundary between "this file describes real hardware" and "this file
      only exists to drive/check simulation" avoids a whole category of confusion later.</p>
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — 2-input AND gate (dataflow)</h2>
    <p>The simplest possible design unit: one entity, one concurrent assignment. Worth typing out by hand once even
    though it's trivial — it's the template every other file you write will follow.</p>
    <div class="file-ref">On disk at: <b>modules/01-combinational-logic/examples/ex1_and_gate.vhd</b></div>
    ${codeBlock("ex1_and_gate.vhd", `library ieee;
use ieee.std_logic_1164.all;

entity and_gate is
    port (
        a : in  std_logic;
        b : in  std_logic;
        y : out std_logic
    );
end entity and_gate;

architecture dataflow of and_gate is
begin
    y <= a and b;
end architecture dataflow;`)}

    <h2>Example 2 — 4-to-1 multiplexer (behavioural)</h2>
    <p>Same idea as the theory section, given here as its own runnable file with a matching testbench so you can see
    the full simulate loop end-to-end before you're asked to write one yourself.</p>
    <div class="file-ref">On disk at: <b>modules/01-combinational-logic/examples/ex2_mux4to1.vhd</b></div>
    ${codeBlock("ex2_mux4to1.vhd", `library ieee;
use ieee.std_logic_1164.all;

entity mux4to1 is
    port (
        sel : in  std_logic_vector(1 downto 0);
        d0, d1, d2, d3 : in  std_logic;
        y   : out std_logic
    );
end entity mux4to1;

architecture behavioural of mux4to1 is
begin
    process (sel, d0, d1, d2, d3)
    begin
        case sel is
            when "00"   => y <= d0;
            when "01"   => y <= d1;
            when "10"   => y <= d2;
            when others => y <= d3;
        end case;
    end process;
end architecture behavioural;`)}

    ${runCommandsWidget("ex2_mux4to1", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">RUNNING THESE</span>
      A browser page can't launch Vivado directly (browsers block that for security), so the buttons above copy
      the exact <code>xvhdl</code>/<code>xelab</code>/<code>xsim</code> command sequence to your clipboard instead —
      paste it into a Command Prompt window that's had <code>settings64.bat</code> loaded. Use the plain button for
      a pass/fail transcript, or the GUI one to open the waveform viewer. See the project README for the full setup.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Rewrite <code>ex2_mux4to1.vhd</code> using the <code>when...else</code> dataflow style from the theory tab
      instead of process+case, and re-run the same testbench against it unmodified — it should pass identically,
      since the testbench only cares about the entity's ports, not how the architecture is written inside. A good
      early exercise in separating "what a design does" (interface, behaviour) from "how it's written" (style).
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Structural 4-bit Ripple-Carry Adder</h2>
    <p><strong>Target time: ~30 minutes.</strong> This exercise checks entity/architecture fundamentals, component
    instantiation (structural style — your third architecture style after dataflow and behavioural), and reading a
    self-checking testbench.</p>

    <h2>Spec</h2>
    <ol>
      <li>Write a <code>half_adder</code> entity/architecture: inputs <code>a, b</code>; outputs <code>sum, carry</code>.</li>
      <li>Write a <code>full_adder</code> entity/architecture: inputs <code>a, b, cin</code>; outputs <code>sum, cout</code>
      — built by <strong>structurally instantiating two half_adders and an OR gate</strong>, not by writing
      <code>sum &lt;= a xor b xor cin</code> directly. The point of this exercise is component instantiation and
      port mapping, not the boolean algebra.</li>
      <li>Write a <code>ripple_adder4</code> entity/architecture: inputs <code>a, b : std_logic_vector(3 downto 0)</code>,
      <code>cin : std_logic</code>; outputs <code>sum : std_logic_vector(3 downto 0)</code>, <code>cout : std_logic</code>
      — built by instantiating four <code>full_adder</code>s in a chain, carry rippling from bit 0 to bit 3.</li>
    </ol>

    <div class="file-ref">
      Skeleton to edit: <b>modules/01-combinational-logic/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/01-combinational-logic/coursework/coursework_tb.vhd</b>
    </div>

    ${runCommandsWidget("coursework_m01", "Simulate your coursework attempt")}

    <div class="callout">
      <span class="callout-label">HOW GRADING WORKS</span>
      The testbench sweeps every combination of a 2-bit-representative test set plus edge cases (0000+0000,
      1111+1111, carry propagation through all 4 bits) and asserts your <code>sum</code>/<code>cout</code> against
      the expected integer addition. It reports <code>PASS</code> or <code>FAIL</code> per vector and a final
      summary line. Run it via Vivado's simulator (GUI or Claude Code + xsim batch — see README) and read the
      transcript.
    </div>

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="half_adder"></span><span>half_adder compiles and passes its own truth table by inspection</span></div>
      <div class="check-item"><span class="check-box" data-item="full_adder"></span><span>full_adder built structurally from 2× half_adder + OR gate</span></div>
      <div class="check-item"><span class="check-box" data-item="ripple"></span><span>ripple_adder4 chains 4× full_adder with correct carry wiring</span></div>
      <div class="check-item"><span class="check-box" data-item="testbench"></span><span>coursework_tb.vhd runs clean — all vectors report PASS</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/01-combinational-logic/solutions/coursework_solution.vhd</b> — try the exercise yourself first; this is here for after, or if you get stuck.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Once your ripple_adder4 passes, try building an 8-bit version by extending the pattern — either by hand
      (8 full_adder instantiations) or, if you want a preview of Module 7's technique, with a
      <code>for...generate</code> loop instead. Compare resource usage conceptually: a ripple-carry adder's
      worst-case delay grows with every extra bit (each stage waits on the previous stage's carry) — a real
      limitation worth knowing about before you assume "just add more bits" is always free.
    </div>
  `,

  quiz: [
    { q: "In VHDL, an entity declaration defines:", options: [
        "The internal behaviour/logic of a module",
        "The external interface (ports) of a module, with no behaviour",
        "A testbench's stimulus sequence",
        "A clock constraint for Vivado's timing engine"
      ], correct: 1 },
    { q: "Two concurrent signal assignments written one after another in an architecture (outside any process) execute:", options: [
        "Top to bottom, like software statements",
        "In a random order chosen by the simulator",
        "Simultaneously and continuously — no top-to-bottom order",
        "Only once, at time zero"
      ], correct: 2 },
    { q: "Why must a process's sensitivity list include every signal it reads?", options: [
        "It's purely a style convention with no functional effect",
        "Because omitting one can cause simulation behaviour to disagree with synthesized hardware",
        "Because Vivado will refuse to open the project otherwise",
        "It only matters for testbenches, never for synthesizable RTL"
      ], correct: 1 },
    { q: "std_logic_vector is best described as:", options: [
        "A numeric type you can add and subtract directly",
        "An array of std_logic bits (a bus) — not inherently numeric",
        "A VHDL keyword for defining a clock",
        "Only usable for output ports, never inputs"
      ], correct: 1 },
    { q: "In VHDL-2008, what changes about 'out' ports compared to VHDL-93/2002?", options: [
        "'out' ports can be read back inside the architecture, unlike in VHDL-93/2002",
        "'out' ports no longer need a type declaration",
        "'out' ports become bidirectional automatically",
        "Nothing — port modes are identical across all VHDL standards"
      ], correct: 0 },
    { q: "(Stretch) Why is 'wait for 10 ns;' never used in synthesizable RTL, only in testbenches?", options: [
        "It's technically allowed in RTL but considered bad style",
        "Real hardware has no notion of an absolute time delay — only clock edges — so this construct has no physical circuit meaning; it only makes sense as simulation-only stimulus",
        "It causes a compile error in any file that also contains a process",
        "It's a testbench-only keyword that doesn't exist in synthesizable VHDL at all"
      ], correct: 1 },
  ],
};

const MODULE_CONTENT = { m01: M01 };

// ---------- MODULE 2 CONTENT ----------
const M02 = {
  id: "m02",
  index: "M02",
  title: "Signals, Processes & Sequential Logic",
  tagline: "How VHDL actually builds a register — and the single biggest source of 'works in sim, wrong on hardware' bugs.",

  theoryHTML: `
    <div class="callout foundation">
      <span class="callout-label">FIRST TIME WORKING WITH A CLOCK? START HERE</span>
      A <strong>clock</strong> is just a signal that toggles between 0 and 1 at a steady, known rate — a square
      wave, physically generated by an oscillator on the board (or, in simulation, by a line like
      <code>clk &lt;= not clk after 5 ns;</code>). The moment it switches from 0 to 1 is a <strong>rising
      edge</strong>; 1 to 0 is a <strong>falling edge</strong>. Synchronous digital design (nearly everything you'll
      build) ties every change of stored state to one of these edges — nothing "just happens" at an arbitrary time
      the way a software variable can change whenever a line of code runs. This is also your first real hardware
      building block: a single storage element that samples its input on a clock edge and holds that value until
      the next edge is called a <strong>flip-flop</strong> (or, loosely, a "register" when you have several of them
      together holding a multi-bit value) — Example 1 below is the smallest possible one.
    </div>

    <h2>2.1 — Everything in Module 1 had no memory</h2>
    <p>Every design in Module 1 was combinational: output = some function of the current inputs, nothing more. There
    was no notion of "before" or "after." Real digital systems need to remember things across clock cycles — a
    counter needs to remember its count, a shift register needs to remember what's already been shifted in. That
    requires a clock, and a new process pattern.</p>

    <h2>2.2 — The clocked process template</h2>
    <p>Almost every sequential element you'll ever write in VHDL follows this exact shape:</p>
    ${codeBlock("template.vhd", `process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            -- synchronous reset behaviour
        else
            -- normal clocked behaviour
        end if;
    end if;
end process;`)}
    <p><code>rising_edge(clk)</code> is a function from <code>std_logic_1164</code> that returns true exactly once
    per clock period, at the 0-to-1 transition — this is what makes the block "synchronous." Everything inside only
    changes at that instant, not continuously the way Module 1's concurrent assignments did.</p>

    <div class="callout">
      <span class="callout-label">SENSITIVITY LIST, REVISITED</span>
      Notice the sensitivity list here is just <code>(clk)</code> — not every signal read inside, unlike Module 1's
      combinational processes. This is correct and intentional: in a purely synchronous design, the process should
      only react to the clock edge. Everything else (like <code>reset</code> or <code>d</code>) is only <em>sampled</em>
      at that edge, not reacted to independently.
    </div>

    ${viz("dff", {}, {
      title: "ANIMATED — WHEN DOES A FLIP-FLOP ACTUALLY SAMPLE?",
      caption: "Press PLAY and follow the cursor. d changes whenever it likes, but q only ever changes on a rising clock edge, taking whatever value d held just before that edge. That one-cycle lag IS the register."
    })}

    <h2>2.3 — Synchronous vs asynchronous reset</h2>
    <p>The template above is a <strong>synchronous</strong> reset — <code>reset</code> is only checked at the clock
    edge, same as any other input. An <strong>asynchronous</strong> reset takes effect immediately, regardless of
    the clock, and needs <code>reset</code> in the sensitivity list too:</p>
    ${codeBlock("async_reset_pattern.vhd", `process (clk, reset)
begin
    if reset = '1' then
        q <= '0';
    elsif rising_edge(clk) then
        q <= d;
    end if;
end process;`)}
    <p>Synchronous resets are generally preferred in modern FPGA design (easier timing closure, no risk of the reset
    itself causing metastability) — this course defaults to synchronous unless a specific reason calls for async.
    You should still be able to recognise and write both, since you'll encounter async resets in existing IP and
    legacy code.</p>

    <h2>2.4 — Signal assignment inside a process doesn't happen "now"</h2>
    <p>This is the single most important semantic difference from software, and it catches almost everyone once.
    Inside a process:</p>
    ${codeBlock("gotcha.vhd", `process (clk)
begin
    if rising_edge(clk) then
        a <= b;
        c <= a;   -- does c get the NEW value of a, or the OLD one?
    end if;
end process;`)}
    <p><code>c</code> gets <strong>b's value from before this clock edge</strong> — the old value of <code>a</code>,
    not the one just assigned on the line above. A signal assignment (<code>&lt;=</code>) schedules an update that
    only becomes visible once the process suspends (here, at the end of this clock edge) — it is never immediately
    readable within the same execution. This is exactly how real flip-flops behave (all registers in a clocked block
    update "simultaneously" on the same edge), and it's why VHDL models it this way.</p>

    ${viz("signalVsVariable", {}, {
      title: "ANIMATED — THE SAME CODE, SIGNAL vs VARIABLE",
      caption: "Step through both columns at once. The variable column updates the instant each line executes; the signal column holds its old value until the process suspends at the end. Same three lines, genuinely different results."
    })}

    <div class="callout warn">
      <span class="callout-label">SIGNALS VS VARIABLES</span>
      A <code>variable</code> (declared and used only inside a process) behaves the opposite way — it updates
      <strong>immediately</strong>, so a variable assigned on one line is readable with its new value on the very
      next line. Variables are useful for things like loop counters or intermediate maths inside a single process,
      but should not be your default — reach for signals unless you have a specific reason to want immediate
      read-after-write behaviour.
    </div>

    <h2>2.5 — Registers, counters, and numeric_std</h2>
    <p>Once you're doing arithmetic (like incrementing a counter) rather than just boolean logic, you need
    <code>ieee.numeric_std</code> and a cast to <code>unsigned</code> or <code>signed</code> — recall from Module 1
    that <code>std_logic_vector</code> has no numeric meaning on its own:</p>
    ${codeBlock("numeric_std_snippet.vhd", `library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- inside the architecture:
signal count_i : unsigned(3 downto 0);
-- inside the clocked process:
count_i <= count_i + 1;   -- valid: unsigned supports "+"
-- output port is std_logic_vector, so cast back on the way out:
count <= std_logic_vector(count_i);`)}
    <p>Note that <code>count_i + 1</code> silently wraps on overflow (15 + 1 becomes 0 for a 4-bit unsigned) — useful
    for a free-running counter, but worth being deliberate about; this exact "silent wraparound" behaviour becomes a
    real design decision once you're doing fixed-point DSP arithmetic in Module 5, where wraparound vs saturation is
    a choice with real consequences for signal quality.</p>

    <h2>2.6 — Testbench-only pattern: waiting for a clock edge</h2>
    <p>Testbenches use a different <code>wait</code> style than the RTL they're testing — not because it's more
    correct, but because a testbench isn't synthesizable hardware, it's a simulation-only script:</p>
    ${codeBlock("tb_pattern.vhd", `clk <= not clk after 5 ns;  -- free-running clock, 10 ns period

-- later, in a stimulus process:
d <= '1';
wait until rising_edge(clk);  -- block here until the next rising edge
wait for 1 ns;                 -- let the registered output settle
-- now check q`)}
    <p><code>wait until rising_edge(clk);</code> is only legal in a process with no sensitivity list (like a
    testbench's stimulus process) — it's how you synchronize stimulus to a clock you're generating elsewhere, rather
    than an arbitrary fixed delay.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — RESET STRATEGIES IN REAL DESIGNS</span>
      <p style="margin-bottom:10px;"><strong>Reset polarity naming.</strong> This course uses active-high resets
      (<code>reset = '1'</code> means "reset now"). Plenty of real designs — especially IP with ASIC heritage, and
      a good chunk of Xilinx's own cores — use <strong>active-low</strong> instead, conventionally named
      <code>rst_n</code> or <code>rstn</code> (the trailing "n" signalling "active-low" by convention), where the
      reset condition is <code>rst_n = '0'</code>. Neither is more "correct"; knowing to check which convention a
      given interface uses before wiring it up is the actual skill.</p>
      <p style="margin-bottom:10px;"><strong>The hybrid approach: asynchronous assert, synchronous deassert.</strong>
      A common real-world compromise neither purely synchronous nor purely asynchronous: the reset takes effect
      immediately when asserted (like an async reset — useful so a stuck/broken clock can't prevent recovery), but
      is only <em>released</em> on a clock edge, through a small synchronizer, to avoid the reset's own release
      moment causing metastability on other registers. This is genuinely more setup than this course's designs
      need, but it's worth recognizing the pattern when you see it in Xilinx IP or a colleague's code.</p>
      <p style="margin-bottom:0;"><strong>Timing constraints on registers.</strong> Every flip-flop has a
      <strong>setup time</strong> (how long its input must be stable before the clock edge) and
      <strong>hold time</strong> (how long after) — violate either and the register's behaviour isn't guaranteed,
      which is the actual root cause behind Module 11's metastability discussion. Asynchronous resets add their own
      analogous constraints (<strong>recovery</strong> and <strong>removal</strong> time) on when the reset signal
      itself may safely change relative to a clock edge — one more reason synchronous reset is usually the simpler,
      safer default.
      </p>
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — D flip-flop, synchronous reset</h2>
    <p>The smallest possible sequential element, and the direct hardware meaning of the clocked-process template
    above. Worth reading slowly once — every register you write for the rest of this course is a wider, fancier
    version of exactly this.</p>
    <div class="file-ref">On disk at: <b>modules/02-sequential-logic/examples/ex1_dff_sync_reset.vhd</b></div>
    ${codeBlock("ex1_dff_sync_reset.vhd", `library ieee;
use ieee.std_logic_1164.all;

entity dff_sync_reset is
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        d     : in  std_logic;
        q     : out std_logic
    );
end entity dff_sync_reset;

architecture rtl of dff_sync_reset is
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                q <= '0';
            else
                q <= d;
            end if;
        end if;
    end process;
end architecture rtl;`)}

    <h2>Example 2 — 4-bit up counter, with enable</h2>
    <p>Adds two things on top of Example 1: real arithmetic (<code>numeric_std</code>) and an <code>enable</code>
    input, which is an extremely common pattern — almost every register you'll write for the DSP modules has some
    form of enable, since you rarely want every register in a design updating on every single clock cycle.</p>
    <div class="file-ref">On disk at: <b>modules/02-sequential-logic/examples/ex2_counter4bit.vhd</b></div>
    ${codeBlock("ex2_counter4bit.vhd", `library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity counter4bit is
    port (
        clk    : in  std_logic;
        reset  : in  std_logic;
        enable : in  std_logic;
        count  : out std_logic_vector(3 downto 0)
    );
end entity counter4bit;

architecture rtl of counter4bit is
    signal count_i : unsigned(3 downto 0);
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                count_i <= (others => '0');
            elsif enable = '1' then
                count_i <= count_i + 1;
            end if;
        end if;
    end process;

    count <= std_logic_vector(count_i);
end architecture rtl;`)}

    ${runCommandsWidget("ex2_counter4bit", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">WATCH FOR</span>
      Run this one with the GUI/waveform option and watch <code>count</code> climb from 0 to 15 then wrap back to 0
      — then toggle <code>enable</code> low partway through and confirm it genuinely holds, not just "looks" held.
      This is a good habit to build now: don't just trust a PASS transcript, glance at the waveform at least once
      per new construct so you're building real intuition for what the hardware is doing.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — 4-bit Universal Shift Register</h2>
    <p><strong>Target time: ~30 minutes.</strong> Checks: the clocked-process template, a 4-way <code>case</code>
    inside a process (rather than outside one, like Module 1's mux), and bit-vector concatenation for shifting.</p>

    <h2>Spec</h2>
    <p>Build <code>universal_shift_reg4</code>: a 4-bit register with a 2-bit <code>mode</code> select that supports
    four operations, chosen each clock edge:</p>
    <ul>
      <li><code>mode = "00"</code> — <strong>hold</strong>: output unchanged.</li>
      <li><code>mode = "01"</code> — <strong>shift right</strong>: <code>serial_in</code> enters bit 3 (MSB), every
      bit moves one position toward bit 0, old bit 0 is discarded.</li>
      <li><code>mode = "10"</code> — <strong>shift left</strong>: <code>serial_in</code> enters bit 0 (LSB), every
      bit moves one position toward bit 3, old bit 3 is discarded.</li>
      <li><code>mode = "11"</code> — <strong>parallel load</strong>: output becomes <code>parallel_in</code> directly.</li>
    </ul>
    <p>A synchronous, active-high <code>reset</code> clears the output to <code>"0000"</code> regardless of mode.</p>

    <div class="callout">
      <span class="callout-label">HINT — BIT CONCATENATION</span>
      VHDL's <code>&amp;</code> operator concatenates bits/vectors. For a 4-bit signal <code>q_i</code>, shifting
      right by one and feeding a new MSB looks like <code>q_i &lt;= serial_in &amp; q_i(3 downto 1);</code> — the
      right-hand side is 1 bit + 3 bits = 4 bits total, assigned MSB-first. Shifting left is the mirror image.
    </div>

    <div class="file-ref">
      Skeleton to edit: <b>modules/02-sequential-logic/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/02-sequential-logic/coursework/coursework_tb.vhd</b>
    </div>

    ${runCommandsWidget("coursework_m02", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="hold"></span><span>hold mode leaves q unchanged</span></div>
      <div class="check-item"><span class="check-box" data-item="shiftright"></span><span>shift-right correctly feeds serial_in into the MSB</span></div>
      <div class="check-item"><span class="check-box" data-item="shiftleft"></span><span>shift-left correctly feeds serial_in into the LSB</span></div>
      <div class="check-item"><span class="check-box" data-item="load"></span><span>parallel load and synchronous reset both work</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/02-sequential-logic/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Add a fifth mode (e.g. <code>mode = "11"</code> repurposed, or widen mode to 3 bits) that loads the register
      with the bitwise complement of its current value (<code>q_i &lt;= not q_i;</code>) — a genuinely different
      kind of operation from the shift/load modes already there, good practice for extending a case statement
      without breaking the existing behaviour. Re-run the existing testbench first to confirm you haven't broken
      anything, then write your own quick check for the new mode.
    </div>
  `,

  quiz: [
    { q: "In a clocked process using the standard `if rising_edge(clk) then ... end if;` pattern, the sensitivity list should normally contain:", options: [
        "Every signal read anywhere inside the process",
        "Just clk (for a purely synchronous design with synchronous reset)",
        "Nothing — clocked processes never need a sensitivity list",
        "clk and every output signal the process drives"
      ], correct: 1 },
    { q: "Inside a process, if you write `a <= b; c <= a;` in that order on a clock edge, what does c end up with?", options: [
        "The brand-new value just assigned to a on the previous line",
        "b's old value from before this clock edge (i.e. a's value prior to this update)",
        "Whatever c already was — the assignment is ignored",
        "This is a syntax error in VHDL-2008"
      ], correct: 1 },
    { q: "What's the key practical difference between a variable and a signal inside a process?", options: [
        "They are functionally identical in VHDL-2008",
        "Variables update immediately (readable on the next line); signals only update once the process suspends",
        "Variables can only hold std_logic; signals can hold any type",
        "Signals are faster in simulation but variables are required for synthesis"
      ], correct: 1 },
    { q: "An asynchronous reset differs from a synchronous one in that it:", options: [
        "Only works in testbenches, never in synthesizable RTL",
        "Takes effect immediately, regardless of the clock edge — and needs to be in the sensitivity list",
        "Is required by the IEEE std_logic_1164 standard for all designs",
        "Cannot be used together with an enable signal"
      ], correct: 1 },
    { q: "Why does `count_i + 1` on a 4-bit unsigned silently produce 0 when count_i was 15?", options: [
        "It's a simulator bug that only shows up in Vivado's xsim",
        "Unsigned arithmetic in numeric_std wraps on overflow by default — there's no automatic saturation", 
        "You must always add 1 as an integer, never a numeric_std value, or this happens",
        "It only happens if the reset signal is left floating"
      ], correct: 1 },
    { q: "(Stretch) What is the 'async-assert, sync-deassert' reset strategy, and why use it?", options: [
        "A style where reset is never used at all, relying purely on power-on defaults",
        "The reset takes effect immediately when asserted (recovering even from a stuck clock), but is only released on a clock edge through a synchronizer, avoiding metastability risk at the moment of release",
        "A reset that only works during simulation, never in real hardware",
        "A naming convention with no functional difference from a plain synchronous reset"
      ], correct: 1 },
  ],
};

MODULE_CONTENT.m02 = M02;

// ---------- MODULE 3 CONTENT ----------
const M03 = {
  id: "m03",
  index: "M03",
  title: "Finite State Machines (Moore & Mealy)",
  tagline: "The workhorse pattern for anything with 'modes' or 'sequences of behaviour' — and the Moore/Mealy split that shapes how fast your output can react.",

  theoryHTML: `
    <div class="callout foundation">
      <span class="callout-label">NEVER WORKED WITH STATE MACHINES BEFORE? START HERE</span>
      Forget VHDL for a second. A <strong>state machine</strong> is just a system that's always in exactly one of a
      fixed, known set of "modes" — and moves between them according to fixed rules. A traffic light is one: it's
      always exactly RED, or exactly GREEN, or exactly YELLOW, never a blend, and there are clear rules for what
      comes next (RED → GREEN → YELLOW → RED). A vending machine is another: IDLE, COIN_INSERTED, DISPENSING — each
      a distinct mode with its own behaviour. That's the whole concept. Everything in this module is about how to
      express exactly that idea precisely enough that VHDL (and the hardware it becomes) can execute it. A genuinely
      useful habit before writing any FSM in code: sketch the states as circles and the transitions as labelled
      arrows between them on paper first. If you can't draw it cleanly, the code won't come out clean either — the
      hard thinking is in the diagram, not the VHDL syntax.
    </div>

    <h2>3.1 — What an FSM actually is in VHDL</h2>
    <p>A finite state machine is nothing exotic: it's a register (Module 2's clocked process) holding "which state
    are we in," plus combinational logic that decides the next state and the outputs. Everything you need is already
    in your toolkit — this module is really about a specific, very common <em>way of organising</em> the processes
    you already know how to write.</p>

    <h2>3.2 — Two-process style</h2>
    <p>The convention this course uses (and the one you'll see most often in real designs) splits an FSM into two
    processes with clearly separate jobs:</p>
    ${codeBlock("two_process_skeleton.vhd", `type state_t is (S_A, S_B, S_C);
signal state, next_state : state_t;

-- process 1: state register — the ONLY place "state" is ever assigned
p_reg: process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            state <= S_A;
        else
            state <= next_state;
        end if;
    end if;
end process p_reg;

-- process 2: next-state logic — pure combinational function of
-- (state, inputs), decides what next_state should become
p_next: process (state, some_input)
begin
    case state is
        when S_A => ...
        when S_B => ...
        when S_C => ...
    end case;
end process p_next;`)}
    <p>Keeping these separate is a deliberate discipline, not a VHDL requirement — it makes the design much easier
    to reason about (and debug) once it grows past a handful of states, because "what triggers a state change" and
    "what happens on a clock edge" are never tangled together in the same block.</p>

    ${viz("fsm", {}, {
      title: "INTERACTIVE — STEP AN FSM THROUGH ITS TRANSITIONS",
      caption: "A sequence detector for 1011. Set the input bit, then press STEP to apply a clock edge. The lit arrow is the transition just taken; the double-ringed state is where the output asserts. Try feeding it 1-0-1-1."
    })}

    <h2>3.3 — Moore: output is a function of state only</h2>
    <p>In a <strong>Moore</strong> machine, outputs depend <em>only</em> on the current state — never directly on
    inputs. This means outputs can be written as a simple concurrent assignment outside any process, exactly like
    Module 1's dataflow style:</p>
    ${codeBlock("moore_output.vhd", `some_output <= '1' when state = S_MATCH else '0';`)}
    <p>Because the output is purely registered state, it's glitch-free and stable for the entire clock period — but
    it also means the output can only ever change the cycle <em>after</em> the state that produces it is reached.</p>

    <h2>3.4 — Mealy: output is a function of state AND input</h2>
    <p>In a <strong>Mealy</strong> machine, outputs depend on state <em>and</em> the current input, computed
    combinationally — usually right inside the next-state process, since both share the same
    <code>(state, input)</code> dependency:</p>
    ${codeBlock("mealy_output.vhd", `p_comb: process (state, some_input)
begin
    some_output <= '0';  -- default, avoids an unintended latch (see 3.5)
    case state is
        when S_B =>
            if some_input = '1' then
                next_state   <= S_C;
                some_output  <= '1';  -- asserted THIS cycle, combinationally
            else
                next_state <= S_B;
            end if;
        -- ...
    end case;
end process p_comb;`)}
    <p>The practical trade-off: Mealy machines often need <strong>fewer states</strong> than the equivalent Moore
    machine (no need for a dedicated "just matched" state to hold an output for a cycle) and react <strong>one clock
    cycle faster</strong> — but the output is a raw combinational function of a possibly-noisy input, so in a design
    with real timing constraints it's more exposed to glitches than a registered Moore output. Both styles are used
    constantly in real designs; picking one is a genuine engineering decision, not a right-or-wrong question.</p>

    <div class="callout">
      <span class="callout-label">SEE IT SIDE BY SIDE</span>
      This module's two examples implement the <em>exact same</em> detector — Mealy style — and this module's
      coursework asks you to build the Moore equivalent of that same detector. Once both are working, that's the
      best way to actually feel the one-cycle timing difference, rather than just reading about it.
    </div>

    <h2>3.5 — Common trap: forgetting a default assignment</h2>
    <p>Look again at the <code>some_output &lt;= '0';</code> line right at the top of the Mealy process above,
    before the <code>case</code>. If a signal isn't assigned on every possible path through a combinational process,
    VHDL infers a <strong>latch</strong> to hold its previous value on the paths where it wasn't touched — almost
    always not what you intended for control logic like this. The fix is the same instinct as Module 1's sensitivity
    list warning: give every output a default value at the top of the process, then let the case/if statements
    override it only where needed.</p>

    <h2>3.6 — VHDL-2008 enumerated types for state</h2>
    <p><code>type state_t is (S_IDLE, S_GOT1, ...);</code> is an <strong>enumerated type</strong> — Vivado picks an
    actual bit encoding for you at synthesis time (binary, one-hot, or gray, depending on settings and state count),
    which is one of several reasons to prefer this over manually declaring states as raw <code>std_logic_vector</code>
    constants: it's more readable, and you're not prematurely committing to an encoding the synthesis tool might
    choose better than you would by hand.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — STATE ENCODING AND ROBUSTNESS</span>
      <p style="margin-bottom:10px;"><strong>Binary vs one-hot encoding.</strong> With <strong>binary</strong>
      encoding, N states need only ceil(log2(N)) flip-flops, but the next-state logic often needs wider comparisons
      (checking several bits at once). With <strong>one-hot</strong> encoding, each state gets its own single bit
      (N states, N flip-flops — more registers), but the logic deciding "am I in state X?" is just reading one bit,
      which is often faster and simpler for the synthesis tool to optimize, especially at high state counts. FPGAs
      have flip-flops in relative abundance compared to the logic fabric between them, which is part of why one-hot
      is frequently the synthesis tool's own default choice for FPGA targets specifically — letting Vivado choose
      (section 3.6) rather than hardcoding an encoding by hand is usually the right call precisely because this
      trade-off is real and device-dependent.</p>
      <p style="margin-bottom:10px;"><strong>Registered Mealy outputs — a common hybrid.</strong> You don't have to
      choose purely Moore or purely Mealy. A frequent real-world pattern: compute the output combinationally
      (Mealy-style, reacting the same cycle) but then register it one more time before it leaves the block —
      getting Mealy's faster reaction to the FSM's own internal state changes while still presenting a clean,
      glitch-free, fully registered signal to whatever's downstream. More registers, but often the best of both.</p>
      <p style="margin-bottom:0;"><strong>What happens if the state register lands somewhere invalid?</strong> A
      one-hot-encoded FSM has states that are supposed to have exactly one bit set — but a glitch, an uninitialized
      power-up state, or (in space/high-reliability applications) a radiation-induced single-event upset could
      leave it with zero bits set, or more than one. A <strong>safe state machine</strong> explicitly adds a default
      "invalid combination" case (VHDL's <code>when others =></code> already gives you this for free in a
      <code>case</code> statement) that forces a return to a known-good state rather than leaving next-state logic
      undefined for combinations that "shouldn't" occur. Cheap insurance, and standard practice in
      safety-/reliability-conscious designs.</p>
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — Moore traffic light controller</h2>
    <p>A minimal Moore FSM: three states, cycling every clock edge (deliberately simplified — a real controller
    would gate each transition behind a timer, which you now have everything you need to add yourself using Module
    2's counter). The point here is purely the two-process structure and the concurrent Moore outputs.</p>
    <div class="file-ref">On disk at: <b>modules/03-finite-state-machines/examples/ex1_traffic_light_moore.vhd</b></div>
    ${codeBlock("ex1_traffic_light_moore.vhd", `library ieee;
use ieee.std_logic_1164.all;

entity traffic_light_moore is
    port (
        clk    : in  std_logic;
        reset  : in  std_logic;
        red    : out std_logic;
        yellow : out std_logic;
        green  : out std_logic
    );
end entity traffic_light_moore;

architecture rtl of traffic_light_moore is
    type light_state_t is (S_RED, S_GREEN, S_YELLOW);
    signal state, next_state : light_state_t;
begin
    p_reg: process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state <= S_RED;
            else
                state <= next_state;
            end if;
        end if;
    end process p_reg;

    p_next: process (state)
    begin
        case state is
            when S_RED    => next_state <= S_GREEN;
            when S_GREEN  => next_state <= S_YELLOW;
            when S_YELLOW => next_state <= S_RED;
        end case;
    end process p_next;

    red    <= '1' when state = S_RED    else '0';
    green  <= '1' when state = S_GREEN  else '0';
    yellow <= '1' when state = S_YELLOW else '0';
end architecture rtl;`)}

    <h2>Example 2 — Mealy overlapping "101" detector</h2>
    <p>Watches a serial bit stream and asserts <code>detected</code> the same cycle it sees a bit complete the
    pattern "101" — including overlapping matches (e.g. the stream "10101" matches twice: bits 1-3 and bits 3-5).</p>
    <div class="file-ref">On disk at: <b>modules/03-finite-state-machines/examples/ex2_mealy_101_detector.vhd</b></div>
    ${codeBlock("ex2_mealy_101_detector.vhd", `library ieee;
use ieee.std_logic_1164.all;

entity mealy_101_detector is
    port (
        clk      : in  std_logic;
        reset    : in  std_logic;
        bit_in   : in  std_logic;
        detected : out std_logic
    );
end entity mealy_101_detector;

architecture rtl of mealy_101_detector is
    type state_t is (S0, S1, S2);  -- no match, matched "1", matched "10"
    signal state, next_state : state_t;
begin
    p_reg: process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state <= S0;
            else
                state <= next_state;
            end if;
        end if;
    end process p_reg;

    p_comb: process (state, bit_in)
    begin
        detected <= '0';
        case state is
            when S0 =>
                if bit_in = '1' then next_state <= S1; else next_state <= S0; end if;
            when S1 =>
                if bit_in = '1' then next_state <= S1; else next_state <= S2; end if;
            when S2 =>
                if bit_in = '1' then
                    next_state <= S1;
                    detected  <= '1';
                else
                    next_state <= S0;
                end if;
        end case;
    end process p_comb;
end architecture rtl;`)}

    ${runCommandsWidget("ex2_mealy_101", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">WHY ONLY 3 STATES</span>
      Notice this Mealy version needs no dedicated "matched" state — the moment of detection is just an output
      asserted while still transitioning out of S2. The Moore version you'll build in the coursework needs a fourth
      state purely to hold that output steady for a cycle. That extra state is the concrete cost of Moore's
      glitch-free, fully-registered output.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Moore-style Overlapping "101" Detector</h2>
    <p><strong>Target time: ~30 minutes.</strong> Same functional detector as this module's Mealy example, built
    Moore-style — the point isn't the detector itself (you've effectively already designed it), it's translating a
    given state-transition table into the two-process structure and getting comfortable with a 4-state Moore machine.</p>

    <h2>Spec</h2>
    <p>Build <code>moore_101_detector</code>, with a 4-state machine: <code>S_IDLE, S_GOT1, S_GOT10, S_MATCH</code>.
    Transition table:</p>
    <ul>
      <li><code>S_IDLE</code>: bit=1 → <code>S_GOT1</code>; bit=0 → <code>S_IDLE</code></li>
      <li><code>S_GOT1</code>: bit=1 → <code>S_GOT1</code>; bit=0 → <code>S_GOT10</code></li>
      <li><code>S_GOT10</code>: bit=1 → <code>S_MATCH</code>; bit=0 → <code>S_IDLE</code></li>
      <li><code>S_MATCH</code>: bit=1 → <code>S_GOT1</code>; bit=0 → <code>S_GOT10</code></li>
    </ul>
    <p>Output: <code>detected = '1'</code> exactly when <code>state = S_MATCH</code>, otherwise <code>'0'</code> —
    a pure function of state (Moore), so it belongs as a single concurrent assignment, not inside either process.
    Reset is synchronous, active-high, returning to <code>S_IDLE</code>.</p>

    <div class="callout warn">
      <span class="callout-label">TIMING REMINDER</span>
      Because this is Moore, <code>detected</code> will read high starting the cycle <em>after</em> the third
      matching bit is clocked in — not the same cycle, like the Mealy example. The testbench checks it at exactly
      that point; if your simulation is one cycle "late" compared to what you expected, that's very likely why —
      it's not a bug, it's the defining behaviour of Moore output timing from section 3.3.
    </div>

    <div class="file-ref">
      Skeleton to edit: <b>modules/03-finite-state-machines/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/03-finite-state-machines/coursework/coursework_tb.vhd</b>
    </div>

    ${runCommandsWidget("coursework_m03", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="reg"></span><span>state register process: resets to S_IDLE, otherwise advances to next_state</span></div>
      <div class="check-item"><span class="check-box" data-item="next"></span><span>next-state process implements all 4 states x 2 input branches correctly</span></div>
      <div class="check-item"><span class="check-box" data-item="output"></span><span>Moore output is a concurrent assignment, not inside a process</span></div>
      <div class="check-item"><span class="check-box" data-item="testbench"></span><span>coursework_tb.vhd runs clean — all vectors report PASS</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/03-finite-state-machines/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Add a <code>when others =></code> branch to the next-state case statement that forces a return to
      <code>S_IDLE</code> for any state value not explicitly handled — this is the "safe state machine" pattern
      from the theory tab. With only 4 declared states in a <code>type</code> enumeration there's no way to
      accidentally trigger it via simulation, but it's worth writing the habit into your fingers now, since it
      becomes genuinely protective once state encoding is chosen by the synthesis tool rather than guaranteed
      one-to-one with your enumeration.
    </div>
  `,

  quiz: [
    { q: "In the two-process FSM style this course uses, what is process 1 (the state register) responsible for?", options: [
        "Deciding what the next state should be based on inputs",
        "Only ever assigning `state` itself, on the clock edge, from `next_state` (or resetting it)",
        "Computing all of the FSM's outputs",
        "Both computing next_state and driving outputs"
      ], correct: 1 },
    { q: "A Moore machine's outputs are a function of:", options: [
        "The current state only",
        "The current inputs only",
        "Both the current state and the current inputs",
        "The previous state's outputs, delayed by two cycles"
      ], correct: 0 },
    { q: "Compared to an equivalent Moore machine, a Mealy machine's output typically:", options: [
        "Appears one clock cycle later",
        "Can appear in the same cycle as the input that triggers it, and often needs fewer states",
        "Is always slower and needs more states",
        "Cannot be implemented using a case statement"
      ], correct: 1 },
    { q: "Why does a combinational process need a default assignment (e.g. `output <= '0';`) before a case statement that doesn't cover every output on every branch?", options: [
        "Purely a style preference with no functional effect",
        "Without it, VHDL infers a latch to hold the signal's previous value on unhandled paths — usually not what's intended for control logic",
        "It's required syntax and the code won't compile otherwise",
        "It only matters for testbenches, never synthesizable RTL"
      ], correct: 1 },
    { q: "Why use an enumerated type (`type state_t is (S_A, S_B, ...)`) for FSM states instead of manually chosen std_logic_vector constants?", options: [
        "Enumerated types are required by the IEEE std_logic_1164 standard",
        "It's more readable, and lets Vivado choose the bit encoding (binary/one-hot/gray) at synthesis rather than committing to one by hand",
        "std_logic_vector constants can't be used inside a case statement",
        "There's no real difference — it's purely cosmetic"
      ], correct: 1 },
    { q: "(Stretch) What's the key trade-off between binary and one-hot state encoding?", options: [
        "One-hot is always strictly better and binary should never be used",
        "Binary uses fewer flip-flops (ceil(log2(N)) for N states) but often needs wider comparisons; one-hot uses one flip-flop per state (more registers) but each 'am I in state X?' check is a single bit — often faster on FPGAs, which have relatively abundant flip-flops",
        "Binary encoding is only legal for Moore machines; one-hot only for Mealy machines",
        "The two encodings always produce identical synthesized hardware, so the choice never matters"
      ], correct: 1 },
  ],
};

MODULE_CONTENT.m03 = M03;

// ---------- MODULE 4 CONTENT ----------
const M04 = {
  id: "m04",
  index: "M04",
  title: "Testbenches & Verification Fundamentals",
  tagline: "Formalizing the testbench patterns you've already been using — plus two techniques that scale far better than hand-picked vectors.",

  theoryHTML: `
    <div class="callout foundation">
      <span class="callout-label">WONDERING WHY TESTING GETS ITS OWN MODULE? START HERE</span>
      In software, testing often feels optional — ship it, see what breaks, patch it. Hardware doesn't offer that
      luxury: once a design is fabricated (or, for you, once it's genuinely relied upon), fixing a bug can mean a
      full re-spin costing real time and money, or in an FPGA's case at minimum a full re-synthesis and
      re-deployment cycle. <strong>Verification</strong> — proving a design does what it's supposed to, before it's
      trusted — is treated as a discipline in its own right in real hardware teams, often with as many engineers
      dedicated to verification as to design itself. Every testbench you've written since Module 1 has already been
      doing real verification work; this module is where that instinct gets named, examined, and deliberately
      strengthened rather than left as something you picked up by imitation.
    </div>

    <h2>4.1 — What you've already been doing, named properly</h2>
    <p>Every testbench across Modules 1–3 followed the same shape: drive stimulus, wait, compare against an expected
    value, report PASS/FAIL, tally a running total, print a final summary. That shape has a name —
    <strong>self-checking testbench</strong> — and it's worth naming explicitly now that it's second nature, because
    this module is about deliberately levelling it up rather than introducing something unrelated.</p>

    ${viz("testbenchFlow", {}, {
      title: "WHO DRIVES WHAT",
      caption: "The single most common early confusion: the testbench is the top level of a simulation, not the design. It generates the clock and every input; the DUT just reacts. This is why xsim elaborates the testbench, not your entity."
    })}

    <h2>4.2 — Exhaustive testing: when you can just check everything</h2>
    <p>Every testbench so far picked a handful of hand-chosen vectors — reasonable, since e.g. a 4-bit adder has
    512 possible input combinations. But plenty of real components have a genuinely small input space. A 2-bit
    comparator has only 4×4 = 16 combinations total — small enough to test <strong>all of them</strong>, with a loop,
    rather than hoping your hand-picked cases caught every bug:</p>
    ${codeBlock("exhaustive_pattern.vhd", `for ai in 0 to 3 loop
    for bi in 0 to 3 loop
        a <= std_logic_vector(to_unsigned(ai, 2));
        b <= std_logic_vector(to_unsigned(bi, 2));
        wait for 2 ns;
        -- compare DUT outputs against expected, for THIS exact combination
    end loop;
end loop;`)}
    <p>This is strictly stronger than directed testing for small spaces — there's no possibility of an untested
    corner case, because there are no untested cases at all.</p>

    <div class="callout warn">
      <span class="callout-label">WHY THIS DOESN'T SCALE FOREVER</span>
      The input space grows exponentially with bit width. A 32-bit adder has two 32-bit inputs — over 18 quintillion
      combinations, hopelessly beyond exhaustive simulation. Exhaustive testing is a tool for small, well-bounded
      components (comparators, small encoders, individual pipeline stages), not entire systems. For larger designs,
      directed testing (Module 1–3's approach) combined with careful corner-case selection remains the practical
      default — and at the professional end, dedicated frameworks like <strong>OSVVM</strong> and
      <strong>UVVM</strong> add constrained-random stimulus and functional coverage tracking on top of what you're
      learning here. Out of scope for this course, but worth knowing the names for when you're ready to go further.
    </div>

    <h2>4.3 — Golden models: functions as an independent reference</h2>
    <p>So far, "expected" values have either been hardcoded (Module 1's adder test vectors) or computed inline with
    simple if/else logic. A <strong>golden model</strong> takes this further: an independently-written reference
    implementation — often just a VHDL <code>function</code> — that computes the correct answer, kept deliberately
    separate from both the DUT's logic and the loop that drives stimulus:</p>
    ${codeBlock("golden_model_pattern.vhd", `function expected_gt(x, y : integer) return std_logic is
begin
    if x > y then return '1'; else return '0'; end if;
end function;

-- later, inside the stimulus process:
if gt = expected_gt(ai, bi) then
    -- PASS
end if;`)}
    <p>This matters more as designs get more complex — once "the expected value" takes more than a line to compute,
    burying that logic inline in the stimulus loop makes the testbench hard to read and easy to get subtly wrong.
    A named function makes the "what should happen" logic testable and readable on its own.</p>

    <h2>4.4 — Functions vs procedures</h2>
    <p>You've been using <code>procedure</code> since Module 1's <code>check(...)</code> helper — a block that can
    drive signals, call <code>report</code>, and generally cause side effects, but doesn't return a value. A
    <code>function</code> is the complementary tool: it <strong>must</strong> return a value, and by convention
    should be a pure calculation with no side effects — exactly what you want for a golden model. Neither is "more
    correct" than the other; they're suited to different jobs, and real testbenches use both.</p>

    <h2>4.5 — Assertion severities, properly</h2>
    <p>Every testbench so far has used <code>severity error</code> for failures and <code>severity note</code> for
    the final summary — worth being explicit about what these actually do. VHDL defines four severity levels:
    <code>note</code>, <code>warning</code>, <code>error</code>, and <code>failure</code>. In Vivado's <code>xsim</code>,
    only <code>failure</code> halts the simulation by default — <code>error</code> prints prominently (and is what
    you've been using to flag a failed check) but simulation continues, which is exactly what you want: one failing
    vector shouldn't stop you from seeing whether the other 511 pass too.</p>

    <h2>4.6 — Worth knowing exists: file-based test vectors</h2>
    <p>For genuinely large test sets, VHDL can read stimulus from a plain text file at simulation time, using
    <code>std.textio</code> (and, for reading <code>std_logic</code> values directly, the Vivado-supported extension
    <code>ieee.std_logic_textio</code>) — useful once your "test vectors" are really a recorded dataset (e.g. real
    audio samples for a filter) rather than something you'd want to hand-write into VHDL source. Not used in this
    course's examples, since it adds real syntactic complexity for limited benefit at this stage, but worth knowing
    the capability exists for when a DSP module later needs to feed a filter a long, realistic input signal.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — ASSERT, COVERAGE, AND FORMAL METHODS</span>
      <p style="margin-bottom:10px;"><strong>The <code>assert</code> statement, properly.</strong> Every testbench
      in this course writes its own if/else and calls <code>report ... severity error;</code> by hand — clear and
      explicit, good for learning, but VHDL actually has a dedicated <code>assert</code> statement that folds the
      condition and the report together:</p>
      ${codeBlock("assert_syntax.vhd", `assert (y_out = expected)
    report "Mismatch: got " & to_string(y_out)
    severity error;`)}
      <p style="margin-bottom:10px;">Functionally near-identical to what this course's testbenches do manually — the
      condition is checked, and the report only fires if it's <strong>false</strong>. Once you're comfortable with
      the manual pattern (which forces you to think explicitly about pass/fail counting), switching to
      <code>assert</code> for terser checks is a natural next step.</p>
      <p style="margin-bottom:10px;"><strong>Functional coverage.</strong> Exhaustive testing (4.2) guarantees every
      case was checked because there are few enough to enumerate. For larger designs, teams instead track
      <strong>coverage</strong> — did the test suite, across everything it ran, actually exercise the interesting
      corner cases (all four FSM states visited? overflow condition hit? both branches of every if taken?) — as a
      formal, measurable target, rather than trusting intuition that "enough" was tested. OSVVM and UVVM (mentioned
      above) both provide coverage-tracking constructs for exactly this.</p>
      <p style="margin-bottom:0;"><strong>Formal verification.</strong> Beyond simulation entirely: tools exist
      (Property Specification Language / PSL, SystemVerilog Assertions and equivalents, and dedicated formal model
      checkers) that mathematically prove a property holds for <em>all</em> possible inputs and states — not "we
      simulated a lot of cases," but "this is provably true, full stop." Genuinely valuable for safety-critical
      designs and subtle protocol properties (like Module 12's AXI-Stream handshake rules), and a natural next step
      once simulation-based verification feels comfortable.</p>
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — Exhaustive testing with nested loops</h2>
    <p>A small 2-bit comparator (<code>eq</code>/<code>gt</code>/<code>lt</code> outputs), tested across
    <strong>all 16</strong> input combinations rather than a hand-picked subset.</p>
    <div class="file-ref">
      DUT: <b>modules/04-testbenches-verification/examples/comparator2.vhd</b><br>
      Testbench: <b>modules/04-testbenches-verification/examples/ex1_comparator2_exhaustive_tb.vhd</b>
    </div>
    ${codeBlock("comparator2.vhd", `library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity comparator2 is
    port (
        a, b       : in  std_logic_vector(1 downto 0);
        eq, gt, lt : out std_logic
    );
end entity comparator2;

architecture rtl of comparator2 is
begin
    eq <= '1' when unsigned(a) = unsigned(b) else '0';
    gt <= '1' when unsigned(a) > unsigned(b) else '0';
    lt <= '1' when unsigned(a) < unsigned(b) else '0';
end architecture rtl;`)}

    ${runCommandsWidget("ex1_comparator_exhaustive", "Simulate this example")}

    <h2>Example 2 — Same test, refactored with golden-model functions</h2>
    <p>Identical coverage, same DUT — but the expected-value logic is now three named functions instead of inline
    if/else, directly demonstrating the golden-model pattern from the theory above.</p>
    <div class="file-ref">On disk at: <b>modules/04-testbenches-verification/examples/ex2_comparator2_function_tb.vhd</b></div>
    ${codeBlock("ex2_comparator2_function_tb.vhd (excerpt)", `function expected_gt(x, y : integer) return std_logic is
begin
    if x > y then return '1'; else return '0'; end if;
end function;

-- ... expected_eq and expected_lt defined the same way ...

-- inside the stimulus loop:
if eq = expected_eq(ai, bi) and gt = expected_gt(ai, bi) and lt = expected_lt(ai, bi) then
    -- PASS
end if;`)}

    ${runCommandsWidget("ex2_comparator_function", "Simulate this example")}
  `,

  courseworkHTML: `
    <h2>Coursework — Write an Exhaustive, Golden-Model Testbench</h2>
    <p><strong>Target time: ~30 minutes.</strong> The roles are reversed from every previous module: the DUT is
    already given, complete and correct. Your job is to write the <em>testbench</em>, combining both of this
    module's techniques.</p>

    <h2>Spec</h2>
    <p>The DUT, <code>priority_encoder4</code>, is a 4-to-2 priority encoder: given a 4-bit input <code>d</code>,
    it outputs a 2-bit <code>code</code> (the index of the highest-priority set bit, where bit 3 has the highest
    priority) and a <code>valid</code> flag (high if any bit of <code>d</code> is set). It's fully implemented —
    read it, don't edit it.</p>
    <p>Write <code>coursework_tb_skeleton.vhd</code> so it:</p>
    <ol>
      <li>Loops over all 16 possible values of <code>d</code> (0 to 15) — exhaustive, not hand-picked.</li>
      <li>Computes the expected <code>(code, valid)</code> pair via a golden-model <code>function</code>, written
      independently from the DUT's own if/else chain (don't just copy its logic verbatim — write it your own way,
      e.g. a different branch order, to keep it a genuine independent check).</li>
      <li>Compares, reports PASS/FAIL per vector, and prints a final summary — same pattern as every previous
      module's testbenches.</li>
    </ol>

    <div class="file-ref">
      Given, complete DUT: <b>modules/04-testbenches-verification/coursework/priority_encoder4.vhd</b><br>
      Skeleton to edit (this is the testbench you're writing): <b>modules/04-testbenches-verification/coursework/coursework_tb_skeleton.vhd</b>
    </div>

    ${runCommandsWidget("coursework_m04", "Simulate your testbench against the given DUT")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="function"></span><span>golden-model function written independently of the DUT's own logic</span></div>
      <div class="check-item"><span class="check-box" data-item="loop"></span><span>loop covers all 16 combinations of d, not a hand-picked subset</span></div>
      <div class="check-item"><span class="check-box" data-item="report"></span><span>PASS/FAIL reported per vector, with a final pass/fail summary</span></div>
      <div class="check-item"><span class="check-box" data-item="allpass"></span><span>all 16 vectors report PASS against the given DUT</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/04-testbenches-verification/solutions/coursework_tb_solution.vhd</b> — try writing your own first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Rewrite your checking logic using VHDL's <code>assert</code> statement (section 4's "going further" callout)
      instead of your own if/else + report. Functionally identical, but worth doing once so the two styles feel
      equally natural — real codebases use both, and being able to read either fluently matters more than which
      one you personally default to.
    </div>
  `,

  quiz: [
    { q: "What's the main advantage of exhaustive testing (looping over every input combination) versus a handful of hand-picked vectors?", options: [
        "It's always faster to simulate than directed testing",
        "It guarantees every input combination was checked, not just the cases the test author happened to think of — feasible when the input space is small",
        "It removes the need for a self-checking testbench entirely",
        "It only works for clocked, sequential designs"
      ], correct: 1 },
    { q: "In a VHDL testbench, what is a 'golden model'?", options: [
        "The DUT's own synthesized netlist, used as its own reference",
        "An independently-written reference implementation (often a function) used to compute expected results, kept separate from the DUT's own logic",
        "A special testbench-only clock signal",
        "A Xilinx IP core used for comparison"
      ], correct: 1 },
    { q: "Based on how they've been used across this course, what's the practical difference between a `function` and a `procedure`?", options: [
        "Functions must return a value and are conventionally side-effect-free; procedures can drive signals/report and don't have to return a value",
        "They are fully interchangeable in every context",
        "Only procedures can be called from inside a process",
        "Functions can only be used in testbenches, never in synthesizable RTL"
      ], correct: 0 },
    { q: "Why does exhaustive testing become impractical for many real designs?", options: [
        "It's actually always practical, regardless of design size",
        "The input space grows exponentially with input width — a 32-bit adder alone has over 4 billion input combinations for one operand",
        "VHDL doesn't support loops longer than 16 iterations",
        "xsim specifically disallows nested loops in testbenches"
      ], correct: 1 },
    { q: "Which VHDL assertion severity level actually halts an xsim simulation by default?", options: [
        "note",
        "warning",
        "error",
        "failure"
      ], correct: 3 },
    { q: "(Stretch) What is 'functional coverage' as used in verification methodologies like OSVVM/UVVM?", options: [
        "A measure of how much VHDL source code text has been read by the simulator",
        "A formal, measurable tracking of whether the interesting scenarios (specific states visited, corner cases hit, branches taken) were actually exercised by the test suite — rather than relying on intuition that 'enough' was tested",
        "The percentage of a design's logic gates that are physically routed on the FPGA",
        "A synonym for exhaustive testing, used only for very small designs"
      ], correct: 1 },
  ],
};

MODULE_CONTENT.m04 = M04;

// ---------- MODULE 5 CONTENT ----------
const M05 = {
  id: "m05",
  index: "M05",
  title: "DSP Foundations & Fixed-Point Representation",
  tagline: "Real DSP theory from the ground up — sampling, convolution, frequency response, the z-transform and stability, then the fixed-point technique everything after this module is built on.",

  theoryHTML: `
    <div class="callout foundation">
      <span class="callout-label">FOUNDATION — TWO'S COMPLEMENT, EXPLICITLY</span>
      Every module since Module 2 has cast values to <code>signed</code> without ever spelling out how negative
      numbers are actually represented — worth doing once, explicitly, since it underpins everything from here on.
      <strong>Two's complement</strong> is the standard way binary hardware represents signed integers: for an
      N-bit value, the most significant bit carries a <em>negative</em> weight instead of a positive one. For 4
      bits (weights -8, 4, 2, 1 from MSB to LSB): <code>0111</code> = 0+4+2+1 = 7 (the maximum positive value),
      while <code>1000</code> = -8+0+0+0 = -8 (the minimum, most negative value) — notice the range is asymmetric
      (-8 to +7, not -7 to +7), a direct consequence of there being no separate "negative zero." A quick trick
      worth internalizing: to negate a two's complement value, invert every bit and add 1 — e.g. 3 = <code>0011</code>,
      invert to <code>1100</code>, add 1 to get <code>1101</code> = -8+4+0+1 = -3. This is exactly what
      <code>numeric_std</code>'s <code>signed</code> type and all the arithmetic operators you've been using
      (<code>+</code>, <code>-</code>, <code>*</code>) implement automatically — you've been relying on this
      representation the whole course; now you know precisely what it is.
    </div>

    <h2>5.1 — Signals: continuous-time vs discrete-time</h2>
    <p>A real-world quantity varying over time — voltage from a microphone, say — is a <strong>continuous-time
    signal</strong>, written <code>x(t)</code>: defined at every instant. The moment an ADC samples it, you get a
    <strong>discrete-time signal</strong>, written <code>x[n]</code>: a sequence of numbers indexed by integer
    <code>n</code>, with no meaning "between" samples. The gap between samples is the <strong>sampling period</strong>
    <code>T = 1/fs</code>, where <code>fs</code> is the <strong>sampling rate</strong> (samples per second).</p>
    <p>Everything you've built so far in this course lives entirely in the discrete-time world — a VHDL register
    holds one sample, updated once per clock edge, and that clock edge <em>is</em> your sampling instant. The ADC/DAC
    boundary (converting real-world continuous signals into the <code>x_in</code> port of one of your entities, or
    back out again) is real analog hardware outside this course's scope — but everything downstream of that boundary
    is exactly what you've been designing.</p>

    <h2>5.2 — Sampling and the Nyquist-Shannon theorem</h2>
    <p>There's a hard mathematical limit on what you can capture by sampling: the <strong>Nyquist-Shannon
    theorem</strong> states that to faithfully represent a signal, your sampling rate must exceed
    <strong>twice</strong> the highest frequency present in it — <code>fs &gt; 2·fmax</code>. Below that, information
    is destroyed permanently, not just degraded.</p>
    <p>Here's why: every sampled signal's frequency spectrum consists of the original content centered at 0 Hz, plus
    exact mirror-image copies repeating every <code>fs</code> — a direct mathematical consequence of sampling, not a
    design choice. If the signal's content extends above <code>fs/2</code> (the <strong>Nyquist frequency</strong>),
    the original spectrum and its first copy overlap. Once overlapped, that energy is mathematically
    indistinguishable from real lower-frequency content — this is <strong>aliasing</strong>, and no filter applied
    afterward can undo it, because the information genuinely no longer exists separately.</p>

    <div style="margin:20px 0; background:var(--bg-panel); border:1px solid var(--grid-line); border-radius:6px; padding:16px;">
      <svg width="100%" viewBox="0 0 800 470" style="display:block;">
        <text x="40" y="28" fill="#E6EDF0" font-family="'JetBrains Mono',monospace" font-size="13" font-weight="600">SAMPLED ABOVE NYQUIST — spectral copies stay separated</text>
        <line x1="40" y1="170" x2="760" y2="170" stroke="#7C8A91" stroke-width="1"/>
        <text x="760" y="188" fill="#7C8A91" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="end">frequency</text>
        <path d="M 90 170 Q 150 90 210 170" fill="none" stroke="#39FF9F" stroke-width="2"/>
        <text x="150" y="192" fill="#39FF9F" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">signal</text>
        <path d="M 420 170 Q 480 120 540 170" fill="none" stroke="#7C8A91" stroke-width="1.5" opacity="0.7"/>
        <text x="480" y="112" fill="#7C8A91" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">copy at fs</text>
        <path d="M 660 170 Q 715 130 760 170" fill="none" stroke="#7C8A91" stroke-width="1.5" opacity="0.4"/>
        <line x1="315" y1="75" x2="315" y2="170" stroke="#4FB8FF" stroke-width="1" stroke-dasharray="4 3"/>
        <text x="315" y="65" fill="#4FB8FF" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">fs/2 — clear gap</text>

        <text x="40" y="250" fill="#E6EDF0" font-family="'JetBrains Mono',monospace" font-size="13" font-weight="600">SAMPLED BELOW NYQUIST — aliasing occurs</text>
        <line x1="40" y1="390" x2="760" y2="390" stroke="#7C8A91" stroke-width="1"/>
        <text x="760" y="408" fill="#7C8A91" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="end">frequency</text>
        <path d="M 90 390 Q 170 280 250 390" fill="none" stroke="#FFB454" stroke-width="2"/>
        <text x="140" y="412" fill="#FFB454" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">signal</text>
        <path d="M 200 390 Q 280 300 360 390" fill="none" stroke="#7C8A91" stroke-width="1.5" opacity="0.7"/>
        <rect x="200" y="330" width="50" height="60" fill="#FF6B6B" opacity="0.22"/>
        <text x="225" y="322" fill="#FF6B6B" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">overlap</text>
        <line x1="225" y1="290" x2="225" y2="390" stroke="#4FB8FF" stroke-width="1" stroke-dasharray="4 3"/>
        <text x="225" y="280" fill="#4FB8FF" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">fs/2</text>

        <text x="400" y="440" fill="#7C8A91" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">Once overlapped, energy above fs/2 is mathematically indistinguishable</text>
        <text x="400" y="458" fill="#7C8A91" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">from real content below it — no filter can undo this afterward.</text>
      </svg>
    </div>

    <p>This is exactly why every real ADC sits behind an <strong>anti-aliasing filter</strong> (an analog lowpass
    removing everything above <code>fs/2</code> before sampling even happens) — and it's the precise, practical
    reason Module 9's CIC decimator matters: dropping the sample rate by a factor of 4 also drops the new Nyquist
    frequency by 4, so without the comb stages filtering first, decimation itself would introduce aliasing.</p>

    <h2>5.3 — LTI systems and convolution</h2>
    <p>Every filter in this course (and almost every filter you'll ever build) is a <strong>Linear Time-Invariant
    (LTI)</strong> system. Both properties are worth stating precisely, since together they're what makes the whole
    rest of this theory possible:</p>
    <ul>
      <li><strong>Linearity</strong>: scaling or summing inputs scales or sums outputs the same way — if input
      <code>x1[n]</code> produces <code>y1[n]</code> and <code>x2[n]</code> produces <code>y2[n]</code>, then
      <code>a·x1[n] + b·x2[n]</code> produces <code>a·y1[n] + b·y2[n]</code>.</li>
      <li><strong>Time-invariance</strong>: shifting the input in time shifts the output the same way, with no other
      change — the system behaves identically regardless of when you apply the input.</li>
    </ul>
    <p>Here's why this matters so much: any discrete-time signal can be decomposed into a sum of scaled, shifted
    impulses — <code>x[n] = Σ x[k]·δ[n-k]</code>, where <code>δ</code> is a single unit impulse. By linearity, the
    output is the same sum of scaled, shifted copies of the system's response to a single impulse (its
    <strong>impulse response</strong>, <code>h[n]</code>). That sum has a name:</p>
    ${codeBlock("convolution.txt", `y[n] = Σ x[k]·h[n-k]   (equivalently:  y[n] = Σ h[k]·x[n-k])
        k                                       k`)}
    <p>This is <strong>convolution</strong> — and it's exactly Module 7's FIR equation. It isn't a coincidence or an
    approximation; convolution is the <em>mathematically inevitable</em> consequence of any system being linear and
    time-invariant. This is also precisely why Module 7's testbenches could verify a filter by feeding it a single
    impulse and reading out the coefficients directly — the impulse response <em>is</em> the coefficient sequence,
    by definition, for a FIR filter.</p>

    <h2>5.4 — Frequency response: what a filter actually does to a signal</h2>
    <p>LTI systems have a remarkable property: feed one a pure sinusoid at some frequency, and the output is a
    sinusoid at <em>exactly the same frequency</em> — only scaled in amplitude and shifted in phase, never distorted
    into a different shape or frequency. (Sinusoids are the <strong>eigenfunctions</strong> of LTI systems, if you
    want the formal name for this — every frequency component passes through independently, unaffected by any other
    frequency present.) This is what makes "frequency response" a meaningful, well-defined concept at all: a filter
    can be fully characterized by how much it scales and phase-shifts every possible input frequency.</p>
    <p>The <strong>frequency response</strong> <code>H(e^jω)</code> — a complex-valued function of frequency
    <code>ω</code> — captures both pieces at once: its magnitude <code>|H(e^jω)|</code> is the <strong>gain</strong>
    at that frequency (how much bigger or smaller the output is), and its angle is the <strong>phase shift</strong>.
    A lowpass filter has <code>|H|</code> near 1 for low frequencies and near 0 for high ones; Module 7's
    <code>[1,2,1]</code> kernel is exactly this shape. Plotting <code>|H(e^jω)|</code> against <code>ω</code> is
    literally "what does this filter do" made visual — this is what filter design tools show you, and it's the
    formal object behind every "lowpass/highpass/bandpass" description you'll ever read.</p>

    <h2>5.5 — The z-transform, transfer functions, poles, and zeros</h2>
    <p>The <strong>z-transform</strong> generalizes frequency response into a tool for actually analyzing a filter's
    structure. For a sequence <code>x[n]</code>, its z-transform is
    <code>X(z) = Σ x[n]·z⁻ⁿ</code>, where <code>z</code> is a complex variable. Any LTI system's difference equation
    (its VHDL update rule, essentially) can be rewritten as a <strong>transfer function</strong>
    <code>H(z) = Y(z)/X(z)</code> — a ratio of polynomials in <code>z</code>. For a general IIR filter (Module 8's
    equation):</p>
    ${codeBlock("transfer_function.txt", `H(z) = (b0 + b1·z⁻¹ + b2·z⁻² + ...) / (1 + a1·z⁻¹ + a2·z⁻² + ...)`)}
    <p>The roots of the numerator are the filter's <strong>zeros</strong> (frequencies where the output goes
    exactly to zero); the roots of the denominator are its <strong>poles</strong>. Poles and zeros between them
    entirely determine a filter's behavior — this is the actual mathematical object underneath every "1st-order",
    "2nd-order (biquad)", "pole", and "zero" term you'll encounter in DSP.</p>
    <p>Crucially, setting <code>z = e^jω</code> (walking around the <strong>unit circle</strong> in the complex
    plane) turns the z-transform back into the frequency response from section 5.4 — <code>H(e^jω)</code> is just
    <code>H(z)</code> evaluated on that circle. A pole sitting close to the unit circle at some angle produces a
    sharp peak in the frequency response near that corresponding frequency; a zero close to the unit circle produces
    a sharp dip. This is the deep reason IIR filters can achieve sharp frequency responses with so few coefficients
    (Module 8, section 8.2) — a pole placed precisely can do a lot of frequency-shaping work that would take many,
    many FIR taps to approximate.</p>

    <h2>5.6 — Stability: the unit circle criterion, made concrete</h2>
    <p>A causal, discrete-time LTI system is stable if and only if <strong>every pole lies strictly inside the unit
    circle</strong> — that is, every pole's magnitude <code>|pole| &lt; 1</code>. This is the precise, formal version
    of Module 8's stability discussion, and it's worth working through your own two Module 8 examples against it
    directly:</p>
    <p><strong>The leaky integrator</strong> (<code>y[n] = y[n-1] + (x[n]-y[n-1])·2⁻ᴷ</code>) rearranges to
    <code>y[n] = (1-2⁻ᴷ)·y[n-1] + 2⁻ᴷ·x[n]</code>, giving transfer function
    <code>H(z) = 2⁻ᴷ / (1 - (1-2⁻ᴷ)·z⁻¹)</code> — a single pole at <code>z = 1-2⁻ᴷ</code>. For any
    <code>K ≥ 1</code>, that's strictly less than 1 in magnitude: <strong>inside</strong> the unit circle. Stable,
    exactly as the testbench demonstrated by converging.</p>
    <p><strong>The unstable accumulator</strong> (<code>y[n] = y[n-1] + x[n]</code>) has transfer function
    <code>H(z) = 1/(1-z⁻¹)</code> — a single pole at <code>z = 1</code>, sitting <strong>exactly on</strong> the
    unit circle. This is the marginal case: not technically diverging to infinity for a bounded input the way a pole
    outside the circle would, but never settling either — precisely the unbounded growth (and eventual wraparound)
    your Example 2 testbench observed. A pole on the unit circle is the textbook boundary between stable and
    unstable, and this course's simplest possible example sits exactly on it.</p>

    <h2>5.7 — Linear phase and symmetric coefficients</h2>
    <p>One more concrete payoff: a FIR filter whose coefficients are <strong>symmetric</strong>
    (<code>h[k] = h[N-1-k]</code>, front-to-back mirror image) has exactly <strong>linear phase</strong> — its phase
    shift grows linearly with frequency, which corresponds to every frequency component being delayed by the
    <em>same</em> amount of time (a constant <strong>group delay</strong>), rather than different frequencies being
    shifted by different amounts. That matters whenever a filter shouldn't distort a signal's timing relationships
    — audio and instrumentation are common cases. Module 7's <code>[1,2,1]</code> and <code>[1,2,3,2,1]</code>
    kernels are both symmetric — not a coincidence; it's a common, deliberate FIR design choice, and IIR filters
    generally <em>can't</em> achieve exact linear phase at all, which is one more real trade-off behind the
    FIR-vs-IIR decision from Module 8.</p>

    <h2>5.8 — Why FPGAs do DSP in fixed-point, not floating-point</h2>
    <p>Floating-point hardware (dedicated exponent/mantissa handling, normalization, rounding modes) is expensive in
    silicon and largely unnecessary for most signal-processing pipelines, where the dynamic range of a signal is
    usually well understood in advance. FPGA fabric — including the DSP48 hard macros baked into your Zynq
    UltraScale+ device — is fundamentally built around fast, cheap, fixed-point multiply-accumulate. Learning to
    think in fixed-point isn't a workaround; it's the native language of FPGA DSP.</p>

    <h2>5.9 — Q format notation</h2>
    <p>This course uses the convention <strong>Qm.n</strong>: <code>m</code> bits for the integer part (whose MSB
    doubles as the sign bit for signed numbers) and <code>n</code> bits for the fractional part, for a total width
    of <code>m+n</code> bits. Example: <strong>Q1.7</strong> — 1 integer bit (used entirely as sign), 7 fractional
    bits, 8 bits total, representing real values from -1.0 up to (but not including) +1.0.</p>
    <div class="callout warn">
      <span class="callout-label">CONVENTIONS VARY — CHECK THE SOURCE</span>
      Not every datasheet or paper uses Qm.n the same way — some exclude the sign bit from <code>m</code> entirely.
      Always check how a specific source defines it before trusting a number; this course is internally consistent,
      but "Q1.15" in one document isn't guaranteed to mean the same bit layout in another.
    </div>

    ${viz("fixedPoint", {}, {
      title: "INTERACTIVE — CLICK BITS, MOVE THE BINARY POINT",
      caption: "Click any bit to toggle it; drag the slider to move the binary point. The same 8 raw bits mean completely different real-world values depending on the Q format you've decided they're in — and that decision lives only in your head and your comments, never in the hardware."
    })}

    <h2>5.10 — The scaling relationship</h2>
    <p>The hardware only ever stores a plain two's-complement integer. The "binary point" is a bookkeeping fiction —
    it exists in your head and your documentation, not in the silicon. The relationship is simple:</p>
    ${codeBlock("scaling.txt", `real_value = raw_two's_complement_integer * 2^(-n)

-- Example, Q1.7 (n=7):
-- raw = 64   ->  real value = 64  * 2^-7 = 0.5
-- raw = -64  ->  real value = -64 * 2^-7 = -0.5
-- raw = 127  ->  real value = 127 * 2^-7 = 0.9921875  (the maximum representable value)
-- raw = -128 ->  real value = -128 * 2^-7 = -1.0        (the minimum representable value)`)}
    <p>Every fixed-point operation you'll ever write — add, multiply, filter — is genuinely just ordinary two's
    complement integer arithmetic. The Q format only tells you (and whoever reads your code) how to <em>interpret</em>
    the result; VHDL itself has no idea a binary point exists unless you use the dedicated <code>ieee.fixed_pkg</code>
    package (VHDL-2008's <code>sfixed</code>/<code>ufixed</code> types), which tracks it automatically. This course
    sticks to plain <code>numeric_std</code> (<code>signed</code>/<code>unsigned</code>) throughout, since that's
    what you'll see in the overwhelming majority of real production RTL — but it's worth knowing
    <code>ieee.fixed_pkg</code> exists for when a design's arithmetic chain gets complex enough that manual
    bit-counting becomes error-prone.</p>

    <h2>5.11 — Bit growth: addition</h2>
    <p>Adding two Qm.n numbers can produce a result needing one more integer bit than either input — same intuition
    as adding two 4-digit decimal numbers sometimes needing a 5th digit. The standard fix, seen in this module's
    Example 1, is to <code>resize</code> (sign-extend) both operands by one bit before adding, so the extra headroom
    genuinely exists:</p>
    ${codeBlock("bit_growth_add.vhd", `signal a_s, b_s : signed(7 downto 0);   -- Q2.6 inputs
signal sum_s    : signed(8 downto 0);   -- Q3.6 output — one bit wider
sum_s <= resize(a_s, 9) + resize(b_s, 9);`)}

    <h2>5.12 — Bit growth: multiplication</h2>
    <p>Multiplying a Qm1.n1 value by a Qm2.n2 value produces a full-precision result in
    <strong>Q(m1+m2).(n1+n2)</strong> — widths simply add. Two Q1.7 values multiply to a full Q2.14 (16-bit) result.
    <code>numeric_std</code>'s signed multiply does this automatically:</p>
    ${codeBlock("bit_growth_mult.vhd", `signal a_s, b_s       : signed(7 downto 0);   -- Q1.7
signal product_full  : signed(15 downto 0);   -- Q2.14 — width is 8+8, automatically
product_full <= a_s * b_s;`)}
    <p>Unlike addition, multiplication's bit growth is <em>exact</em> — no information is lost in the full-width
    product. The precision loss happens afterward, when you round that wide result back down to a usable width,
    which is exactly what Example 2 does.</p>

    <h2>5.13 — Rounding vs truncation</h2>
    <p>Once you need to go from a wide result back to a narrower fixed width, you must decide what happens to the
    extra low bits. <strong>Truncation</strong> (just dropping them) is simplest but introduces a small systematic
    downward bias — repeated across a long chain of operations (like every tap of a filter, Module 7 onward), that
    bias adds up. <strong>Round-half-up</strong> fixes this by adding half an output-LSB before dropping the extra
    bits:</p>
    ${codeBlock("round_half_up.vhd", `rounded_full <= product_full + to_signed(64, 16);  -- 64 = 2^6, half of the 7 bits being dropped
result <= std_logic_vector(rounded_full(14 downto 7));  -- now truncate — but it's already rounded`)}

    <h2>5.14 — Saturation vs wraparound</h2>
    <p>Recall Module 2's callout about <code>count_i + 1</code> silently wrapping on overflow — fine for a
    free-running counter, but genuinely dangerous for a signal you're going to listen to or actuate: an unsaturated
    overflow in audio, for instance, doesn't gently clip, it wraps from a large positive value straight to a large
    negative one — an audible, ugly glitch. <strong>Saturation</strong> clamps to the maximum or minimum
    representable value instead, which degrades far more gracefully. This module's coursework builds exactly this.</p>

    ${viz("saturation", {}, {
      title: "INTERACTIVE — WATCH AN OVERFLOW WRAP",
      caption: "5-bit signed, range −16…15. Push a and b until their sum won't fit. Saturation clamps to the rail; wraparound flips to completely the wrong sign — silently, with no error. That difference is the whole reason saturating adders exist."
    })}

    <div class="callout">
      <span class="callout-label">A REAL, WELL-KNOWN GOTCHA</span>
      This module's Example 2 (rounding multiplier) deliberately does <em>not</em> saturate, and calls out a specific
      corner case where that bites: multiplying the most negative representable value by itself
      (-1.0 × -1.0 in Q1.7) produces a true result of exactly +1.0 — which doesn't exist in Q1.7's range. Real
      production multiply blocks handle this with saturation logic, same idea as this module's coursework. Worth
      reading that example's code comments once you get there.
    </div>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — HOW MANY BITS DO YOU ACTUALLY NEED?</span>
      <p style="margin-bottom:10px;"><strong>The SNR-vs-bit-width formula.</strong> Fixed-point word width isn't
      an arbitrary choice — it directly sets your signal's achievable dynamic range. For a signal quantized to N
      bits, the theoretical maximum signal-to-noise ratio from quantization alone is:</p>
      ${codeBlock("snr_formula.txt", `SNR (dB) = 6.02*N + 1.76`)}
      <p style="margin-bottom:10px;">Each additional bit buys roughly 6 dB of dynamic range — this is precisely why
      16-bit CD audio (SNR ≈ 98 dB) sounds meaningfully cleaner than 8-bit audio (SNR ≈ 50 dB), and why
      professional audio work often uses 24-bit (SNR ≈ 146 dB) internally even though the final release is 16-bit —
      extra headroom during processing (especially through many cascaded filter stages, exactly the kind you've
      been building since Module 7) avoids quantization noise compounding across every operation. This formula is
      the actual engineering justification behind "how many bits should my accumulator/filter/DAC be" — not
      guesswork.</p>
      <p style="margin-bottom:0;"><strong>Where <code>ieee.fixed_pkg</code> earns its keep.</strong> This course
      used plain <code>numeric_std</code> throughout (matching most real production RTL), manually tracking the
      binary point in comments and variable names. VHDL-2008's <code>ieee.fixed_pkg</code> package offers
      <code>sfixed</code>/<code>ufixed</code> types that track the binary point automatically through arithmetic —
      genuinely useful once a design has many chained operations at different Q formats, where manual bit-counting
      becomes error-prone. The trade-off is a less universally-recognized style (plenty of production codebases
      still default to plain <code>numeric_std</code>, which is why this course does too) — worth knowing it exists
      and reaching for it once a design's fixed-point bookkeeping gets genuinely hard to track by hand.</p>
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — Fixed-point addition, handled by widening</h2>
    <p>Adds two Q2.6 signed values, widening the output by one bit so overflow is structurally impossible.</p>
    <div class="file-ref">On disk at: <b>modules/05-fixed-point/examples/ex1_fixed_add_widen.vhd</b></div>
    ${codeBlock("ex1_fixed_add_widen.vhd", `library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity fixed_add_widen is
    port (
        a, b : in  std_logic_vector(7 downto 0);  -- Q2.6 signed
        sum  : out std_logic_vector(8 downto 0)   -- Q3.6 signed, one bit wider
    );
end entity fixed_add_widen;

architecture rtl of fixed_add_widen is
    signal a_s, b_s : signed(7 downto 0);
    signal sum_s    : signed(8 downto 0);
begin
    a_s <= signed(a);
    b_s <= signed(b);
    sum_s <= resize(a_s, 9) + resize(b_s, 9);
    sum <= std_logic_vector(sum_s);
end architecture rtl;`)}

    <h2>Example 2 — Fixed-point multiplication, with round-half-up</h2>
    <p>Multiplies two Q1.7 values and rounds the full-precision Q2.14 product back down to Q1.7 — see the code
    comments (and section 5.7 above) for the deliberately-unhandled saturation corner case.</p>
    <div class="file-ref">On disk at: <b>modules/05-fixed-point/examples/ex2_fixed_mult_round.vhd</b></div>
    ${codeBlock("ex2_fixed_mult_round.vhd", `library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity fixed_mult_round is
    port (
        a, b   : in  std_logic_vector(7 downto 0);  -- Q1.7 signed
        result : out std_logic_vector(7 downto 0)   -- Q1.7 signed, rounded
    );
end entity fixed_mult_round;

architecture rtl of fixed_mult_round is
    signal a_s, b_s     : signed(7 downto 0);
    signal product_full : signed(15 downto 0);
    signal rounded_full : signed(15 downto 0);
begin
    a_s <= signed(a);
    b_s <= signed(b);
    product_full <= a_s * b_s;
    rounded_full <= product_full + to_signed(64, 16);
    result <= std_logic_vector(rounded_full(14 downto 7));
end architecture rtl;`)}

    ${runCommandsWidget("ex2_fixed_mult_round", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">WORTH WATCHING</span>
      Run this one with the GUI/waveform option and look at the exact-half-way test case (raw 64 × 65) — you should
      see the rounded result land on 33, not 32, which is the round-half-up behaviour from section 5.6 actually
      doing something, not just a theoretical claim.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Q1.7 Saturating Adder</h2>
    <p><strong>Target time: ~30 minutes.</strong> Example 1 solved bit growth by widening the output. This exercise
    solves the same underlying problem the opposite way: keep the output the same width, and saturate instead of
    overflowing.</p>

    <h2>Spec</h2>
    <p>Build <code>fixed_add_saturate</code>: two Q1.7 signed inputs, one Q1.7 signed output (same width as the
    inputs, unlike Example 1). The 9-bit widened sum (identical setup to Example 1 — given to you) is used only to
    <em>detect</em> whether the true sum fits in 8 bits:</p>
    <ul>
      <li>If the widened sum exceeds <strong>127</strong> (Q1.7's max), output should saturate to <strong>127</strong>.</li>
      <li>If it's below <strong>-128</strong> (Q1.7's min), output should saturate to <strong>-128</strong>.</li>
      <li>Otherwise, output is just the lower 8 bits of the widened sum, unchanged.</li>
    </ul>

    <div class="file-ref">
      Skeleton to edit: <b>modules/05-fixed-point/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/05-fixed-point/coursework/coursework_tb.vhd</b>
    </div>

    ${runCommandsWidget("coursework_m05", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="normal"></span><span>in-range sums pass through unchanged</span></div>
      <div class="check-item"><span class="check-box" data-item="posboundary"></span><span>exactly 127 does NOT incorrectly saturate</span></div>
      <div class="check-item"><span class="check-box" data-item="possaturate"></span><span>sums above 127 correctly saturate to 127</span></div>
      <div class="check-item"><span class="check-box" data-item="negsaturate"></span><span>sums below -128 correctly saturate to -128</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/05-fixed-point/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Widen the design to Q1.15 (16-bit) instead of Q1.7, updating the saturation constants accordingly (the
      solution's generic-based <code>2**(DATA_WIDTH-1)</code> approach makes this a one-line generic-map change,
      not a rewrite — worth confirming that's actually true by trying it). Using the SNR formula from the theory
      tab, what dynamic range does Q1.15 buy you over Q1.7, in dB?
    </div>
  `,

  quiz: [
    { q: "In this course's Qm.n convention, what does Q1.7 mean?", options: [
        "1 fractional bit, 7 integer bits, 8 bits total",
        "1 integer bit (doubling as sign) and 7 fractional bits, 8 bits total, range roughly -1.0 to +0.992",
        "17 bits total, matching the number in the name",
        "A floating-point format with 1 exponent bit and 7 mantissa bits"
      ], correct: 1 },
    { q: "What does VHDL's numeric_std actually store for a fixed-point signal — is the binary point represented in hardware?", options: [
        "Yes, numeric_std has a dedicated binary-point bit that tracks it in hardware",
        "No — it's a plain two's complement integer; the binary point is bookkeeping that exists only in your code comments/documentation, not the silicon",
        "Only ieee.fixed_pkg supports fixed-point at all; numeric_std can't be used for it",
        "The binary point is stored as metadata in the .vhd file but not in the simulation"
      ], correct: 1 },
    { q: "Multiplying a Q1.7 value by another Q1.7 value produces a full-precision result in what format?", options: [
        "Q1.7 — multiplication never changes the format",
        "Q2.14 — widths add: (1+1) integer bits, (7+7) fractional bits",
        "Q1.14 — only the fractional bits add",
        "It depends on the specific values being multiplied"
      ], correct: 1 },
    { q: "Why does truncation (versus round-half-up) matter more as you chain more fixed-point operations together (e.g. many filter taps)?", options: [
        "It doesn't — truncation and rounding are numerically identical over many operations",
        "Truncation introduces a small systematic downward bias that accumulates across many operations, while rounding is roughly unbiased",
        "Truncation only affects the sign bit, never the magnitude",
        "This only matters for floating-point, never fixed-point"
      ], correct: 1 },
    { q: "Why is saturation generally preferred over silent wraparound for a real signal (e.g. audio), even though both are just different ways of handling overflow?", options: [
        "Wraparound is actually always preferred in production DSP designs",
        "Saturation clamps to the nearest representable value on overflow, degrading gracefully; wraparound can flip a large positive value to a large negative one, producing an audible/visible glitch",
        "There's no real difference — both produce identical output for in-range values",
        "Saturation is required by the IEEE numeric_std standard for all signed arithmetic"
      ], correct: 1 },
    { q: "(Stretch) Using SNR(dB) = 6.02*N + 1.76, roughly how much does one additional bit of word width improve dynamic range?", options: [
        "About 1 dB",
        "About 6 dB",
        "About 20 dB",
        "It has no measurable effect on dynamic range"
      ], correct: 1 },
  ],
};

MODULE_CONTENT.m05 = M05;

// ---------- MODULE 6 CONTENT ----------
const M06 = {
  id: "m06",
  index: "M06",
  title: "MAC Units & Pipelining",
  tagline: "The single building block behind every FIR tap, correlator, and matrix multiply — plus the throughput/latency trade-off that shapes how fast any of it can actually run.",

  theoryHTML: `
    <h2>6.1 — What a MAC is, and why it's everywhere</h2>
    <p>A <strong>multiply-accumulate</strong> unit does exactly what it says: <code>acc &lt;= acc + (a * b)</code>,
    a running sum of products. It sounds almost too simple to name — but it's the literal foundation of FIR filters
    (this module leads directly into Module 7), correlators, matrix multiplication, and most of digital signal
    processing generally. It matters enough to FPGA design specifically that AMD/Xilinx devices — including your
    Zynq UltraScale+ — dedicate hard silicon blocks (<strong>DSP48 slices</strong>) purely to fast multiply-accumulate,
    rather than making you build one from general logic fabric every time.</p>

    <h2>6.2 — A basic MAC, and generics</h2>
    <p>This module introduces <code>generic</code> — a way to parameterize an entity's port widths (and other
    values) at instantiation time, rather than hardcoding them:</p>
    ${codeBlock("generic_syntax.vhd", `entity mac_unit is
    generic (
        DATA_WIDTH : integer := 8;   -- default value, can be overridden
        ACC_WIDTH  : integer := 24
    );
    port (
        a, b : in  std_logic_vector(DATA_WIDTH-1 downto 0);  -- ports can reference generics
        acc  : out std_logic_vector(ACC_WIDTH-1 downto 0)
    );
end entity mac_unit;`)}
    <p>This is the realistic way to write reusable DSP building blocks — a real design might need an 8-bit MAC in
    one place and a 16-bit MAC elsewhere; generics let one entity serve both without duplicating code.</p>
    <p>Accumulator width deserves its own comment: rather than saturating every single cycle (like Module 5's
    adder), the standard MAC approach is to just make the accumulator <strong>generously wide</strong> — wide enough
    that overflow essentially can't happen for however many terms you realistically expect to sum. This is exactly
    why real DSP48 accumulators are commonly 48 bits: massive headroom, overflow handling becomes a non-issue by
    design rather than something to actively manage every cycle.</p>

    <h2>6.3 — Why pipeline at all: the timing motivation</h2>
    <p>A combinational chain — multiply, then add, all within one clock cycle — has a propagation delay: the time
    it takes a change at the inputs to settle at the output. The clock period must be at least that long, or the
    circuit won't work reliably (this is exactly what Vivado's timing reports are checking). A longer combinational
    chain forces a longer clock period, i.e. a lower maximum clock frequency. <strong>Pipelining</strong> breaks a
    long combinational chain into shorter stages, each separated by a register — each stage now only needs to settle
    within a (shorter) single clock period, which lets you clock the whole design faster.</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: WHERE "PROPAGATION DELAY" ACTUALLY COMES FROM</span>
      Every gate — an AND, a multiplier, an adder's carry chain — is built from transistors that take a small but
      nonzero amount of time to switch state once their inputs change. Chain enough gates together (a multiplier
      feeding an adder feeding another adder, say) and those small delays add up along the longest path the signal
      travels, called the <strong>critical path</strong>. A clock edge can only safely capture a new result once
      every gate on that path has finished switching — ask for a faster clock than the critical path allows, and a
      register can latch a value that hasn't finished settling yet, exactly the kind of failure Vivado's static
      timing analysis is checking for before you ever touch real hardware. Pipelining doesn't make the transistors
      switch faster; it just shortens how many of them sit on the path between one register and the next.
    </div>

    <h2>6.4 — The trade-off: throughput vs latency</h2>
    <p>Pipelining is not free. Splitting multiply-then-add into two registered stages means a given input's result
    doesn't appear until 2 clock edges later, not 1 — <strong>latency</strong> (time from input to that specific
    result) goes up. What you gain is <strong>throughput</strong>: once the pipeline is full, a NEW result still
    emerges every single clock cycle, regardless of how many stages deep the pipeline is. Latency and throughput are
    genuinely different things, and this is the concrete case where that distinction stops being abstract:</p>
    ${viz("pipeline", {}, {
      title: "ANIMATED — LATENCY vs THROUGHPUT, SIDE BY SIDE",
      caption: "Both rows are fed the same inputs A, B, C… every cycle. Watch how the pipelined version's results appear 2 cycles later than the unpipelined one (that's latency) — but once running, both still produce one new result per cycle (that's throughput, unchanged)."
    })}

    <div class="callout">
      <span class="callout-label">CONCRETE EXAMPLE</span>
      A 2-stage pipelined MAC: input presented at cycle N produces its result at cycle N+2 (latency = 2 cycles).
      But if you feed it a NEW input every single cycle, you still get one NEW result every single cycle once the
      pipeline fills — the throughput is 1 result/cycle, identical to the unpipelined version's throughput, just
      shifted later in time. This module's Example 2 testbench makes this literally observable.
    </div>

    <h2>6.5 — Control signals must travel WITH the data</h2>
    <p>Once you split a MAC into stages, a subtlety appears: if <code>enable</code> should gate whether a given
    product gets accumulated, you can't just check the CURRENT value of <code>enable</code> at the accumulate
    stage — by the time a product reaches that stage, the enable that mattered was whatever it was back when THAT
    product entered the pipeline, cycles ago. The fix is to pipeline the control signal alongside the data,
    registering it at every stage the data itself passes through:</p>
    ${codeBlock("control_pipelining.vhd", `-- stage 1
product_reg   <= product_comb;
enable_stage1 <= enable;   -- travels WITH product_comb, not independently

-- stage 2 (later cycle) — checks the PIPELINED copy, not the raw input
if enable_stage1 = '1' then
    acc_i <= acc_i + resize(product_reg, ACC_WIDTH);
end if;`)}
    <p>This exact idea — a control signal delayed in lockstep with the data it describes — reappears, formalized,
    as this module's coursework (<code>valid_in</code>/<code>valid_out</code>), and again later as AXI4-Stream's
    <code>tvalid</code> in Module 12. It's one of the most reused patterns in real streaming hardware design.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — WHAT A REAL DSP48 SLICE ADDS</span>
      <p style="margin-bottom:10px;">This module's MAC is deliberately generic RTL — Vivado's synthesis will map it
      onto DSP48 slices automatically when the widths and structure look right, but a real DSP48E2 (on your Zynq
      UltraScale+) is considerably richer than "multiplier + adder":</p>
      <p style="margin-bottom:10px;"><strong>A built-in pre-adder.</strong> Many DSP48 use cases (FIR filters with
      symmetric coefficients being the classic one — see Module 7 and its Module 15 follow-up) add two samples
      together <em>before</em> multiplying by a shared coefficient. The DSP48 has a dedicated adder ahead of the
      multiplier silicon specifically for this, at effectively no extra resource cost over a plain multiply.</p>
      <p style="margin-bottom:10px;"><strong>Internal pipeline registers.</strong> The slice itself has several
      optional register stages built in (input, multiply, and output stages) — inferring them correctly, rather than
      adding your own external registers that duplicate them, is what lets a design actually hit the DSP48's rated
      maximum clock frequency instead of silently falling back to slower general fabric plus a separate register.</p>
      <p style="margin-bottom:0;"><strong>Cascade paths.</strong> Adjacent DSP48 slices can chain their accumulators
      directly, slice-to-slice, without routing back through general fabric — the mechanism behind how a long FIR
      filter's summing chain (Module 7) stays fast even with dozens of taps. Vivado's synthesis report (or the
      Schematic view, post-synthesis) will tell you whether your design actually inferred DSP48 primitives or fell
      back to LUT-based logic — worth checking once you're past the "does it simulate correctly" stage.</p>
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — A basic, unpipelined MAC</h2>
    <p>Multiply and accumulate both happen within one clock cycle. Generic-parameterized data and accumulator
    widths; full precision kept in the accumulator (no rounding of intermediate products — accumulate exact, round
    once at the end if you ever need to).</p>
    <div class="file-ref">On disk at: <b>modules/06-mac-pipelining/examples/ex1_mac_unit.vhd</b></div>
    ${codeBlock("ex1_mac_unit.vhd", `library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity mac_unit is
    generic (
        DATA_WIDTH : integer := 8;
        ACC_WIDTH  : integer := 24
    );
    port (
        clk    : in  std_logic;
        clear  : in  std_logic;
        enable : in  std_logic;
        a, b   : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        acc    : out std_logic_vector(ACC_WIDTH-1 downto 0)
    );
end entity mac_unit;

architecture rtl of mac_unit is
    signal a_s, b_s : signed(DATA_WIDTH-1 downto 0);
    signal product  : signed(2*DATA_WIDTH-1 downto 0);
    signal acc_i    : signed(ACC_WIDTH-1 downto 0) := (others => '0');
begin
    a_s <= signed(a);
    b_s <= signed(b);
    product <= a_s * b_s;

    process (clk)
    begin
        if rising_edge(clk) then
            if clear = '1' then
                acc_i <= (others => '0');
            elsif enable = '1' then
                acc_i <= acc_i + resize(product, ACC_WIDTH);
            end if;
        end if;
    end process;

    acc <= std_logic_vector(acc_i);
end architecture rtl;`)}

    <h2>Example 2 — The same MAC, pipelined into 2 stages</h2>
    <p>Identical interface and eventual result — multiply and accumulate now happen in separate registered stages.
    See the code's comments for the known simplification around how <code>clear</code> interacts with a value
    already "in flight."</p>
    <div class="file-ref">On disk at: <b>modules/06-mac-pipelining/examples/ex2_mac_unit_pipelined.vhd</b></div>
    ${codeBlock("ex2_mac_unit_pipelined.vhd (structure)", `stage1: process (clk)
begin
    if rising_edge(clk) then
        product_reg   <= product_comb;
        enable_stage1 <= enable;   -- control signal travels with the data
    end if;
end process stage1;

stage2: process (clk)
begin
    if rising_edge(clk) then
        if clear = '1' then
            acc_i <= (others => '0');
        elsif enable_stage1 = '1' then
            acc_i <= acc_i + resize(product_reg, ACC_WIDTH);
        end if;
    end if;
end process stage2;`)}

    ${runCommandsWidget("ex2_mac_pipelined", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">WHAT THE TESTBENCH ACTUALLY PROVES</span>
      This example's testbench doesn't just check the final total — it checks that <code>acc</code> is still 0
      immediately after the first real input is presented (the result hasn't arrived yet), and only reflects that
      input 2 clock edges later. That's the throughput/latency distinction from the theory, made into something you
      can watch pass or fail.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Extend Example 2 into a 3-stage pipeline (split multiply, then a partial add, then a final accumulate) and
      re-derive the latency by hand before you simulate — if 2 stages meant results arrive 2 cycles after their
      input, how many cycles should 3 stages take? Update the testbench's expected timing to match your prediction,
      then confirm the simulation agrees. Throughput, notably, should be completely unchanged at 1 result/cycle no
      matter how many stages you add — that invariant is the whole point of pipelining.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Pipelined MAC with a valid_in / valid_out Handshake</h2>
    <p><strong>Target time: ~30 minutes.</strong> Extends Example 2's control-signal-pipelining idea one step
    further: instead of just gating accumulation with a pipelined <code>enable</code>, expose a proper
    <code>valid_out</code> — a registered signal telling downstream logic exactly when <code>acc</code> reflects a
    fresh accumulation.</p>

    <h2>Spec</h2>
    <p>Stage 1 is given, complete, and identical in shape to Example 2. Fill in Stage 2:</p>
    <ul>
      <li>On <code>clear = '1'</code>: reset both the accumulator AND <code>valid_out</code> to their zero states.</li>
      <li>Otherwise, if <code>valid_stage1 = '1'</code>: accumulate the pipelined product, same as Example 2's <code>enable_stage1</code>.</li>
      <li><code>valid_out</code> should <strong>always</strong> be updated to mirror <code>valid_stage1</code>'s
      value — regardless of whether it's '1' or '0' — every single cycle. This unconditional propagation is exactly
      what makes it a correctly pipelined, 2-cycle-delayed copy of <code>valid_in</code>, rather than something that
      only sometimes updates.</li>
    </ul>

    <div class="callout">
      <span class="callout-label">WHY THIS MATTERS BEYOND THIS EXERCISE</span>
      A valid signal pipelined in lockstep with its data is precisely the convention AXI4-Stream's
      <code>tvalid</code> uses (Module 12). Getting comfortable with it here, on a design small enough to trace by
      hand, pays off directly later.
    </div>

    <div class="file-ref">
      Skeleton to edit: <b>modules/06-mac-pipelining/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/06-mac-pipelining/coursework/coursework_tb.vhd</b>
    </div>

    ${runCommandsWidget("coursework_m06", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="clear"></span><span>clear resets both acc and valid_out</span></div>
      <div class="check-item"><span class="check-box" data-item="accumulate"></span><span>accumulation correctly gated by valid_stage1</span></div>
      <div class="check-item"><span class="check-box" data-item="propagate"></span><span>valid_out unconditionally mirrors valid_stage1 every cycle</span></div>
      <div class="check-item"><span class="check-box" data-item="testbench"></span><span>coursework_tb.vhd runs clean — all vectors report PASS</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/06-mac-pipelining/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Add a <code>saturate</code> generic (boolean, default false) that, when true, clamps the accumulator to its
      max/min representable value instead of silently wrapping on overflow — the same saturating-vs-wrapping
      distinction from Module 5's adder, now applied to a pipelined accumulator with a control signal already
      travelling alongside the data. Worth noticing that this generic changes the DUT's behaviour without changing
      its port list at all — exactly the kind of parameterization real reusable IP relies on.
    </div>
  `,

  quiz: [
    { q: "What does pipelining actually trade off against what?", options: [
        "It reduces both latency and resource usage simultaneously, with no downside",
        "It typically increases latency (results take more cycles to appear) in exchange for allowing a higher clock frequency and unchanged (or better) throughput",
        "It only affects simulation speed, not real hardware behaviour",
        "It reduces throughput in exchange for lower power consumption"
      ], correct: 1 },
    { q: "Once a pipeline is full, what is its throughput compared to an equivalent unpipelined design?", options: [
        "Always slower, regardless of pipeline depth",
        "Can be the same — one new result per cycle — even though any individual result now takes longer (more cycles) to appear",
        "Throughput and latency are always identical in a pipelined design",
        "Pipelining always doubles throughput regardless of depth"
      ], correct: 1 },
    { q: "Why does a control signal like `enable` need to be pipelined alongside the data, rather than just checked directly at the final stage?", options: [
        "It doesn't — checking the current value of enable at the final stage is always correct",
        "By the time a value reaches a later stage, the enable that should apply to it is whatever it was when that value ENTERED the pipeline, not the current cycle's value",
        "VHDL requires all control signals to be registered, as a language rule",
        "This only matters for testbenches, never synthesizable RTL"
      ], correct: 1 },
    { q: "In `entity mac_unit is generic (DATA_WIDTH : integer := 8; ...)`, what does `:= 8` mean?", options: [
        "DATA_WIDTH is fixed at 8 and cannot be changed",
        "8 is the default value, used unless a different value is supplied when the entity is instantiated",
        "This is a syntax error — generics can't have default values",
        "It means DATA_WIDTH must always be a multiple of 8"
      ], correct: 1 },
    { q: "Why is a MAC's accumulator typically made very wide (e.g. real DSP48 accumulators are commonly 48 bits) rather than saturated every cycle like Module 5's adder?", options: [
        "Wide accumulators are actually slower and should be avoided",
        "Making the accumulator generously wide means overflow essentially can't happen for realistic tap/term counts, avoiding the need to manage it every single cycle",
        "Saturating logic is illegal to use on an accumulator by VHDL language rules",
        "There's no real reason — it's purely a historical convention with no technical basis"
      ], correct: 1 },
    { q: "(Stretch) What does a DSP48 slice's built-in pre-adder let you do, at effectively no extra resource cost over a plain multiply?", options: [
        "Add two samples together before multiplying by a shared coefficient — the mechanism symmetric-coefficient FIR filters exploit",
        "Automatically pipeline any design without writing register stages",
        "Perform floating-point instead of fixed-point arithmetic",
        "Replace the need for an accumulator entirely"
      ], correct: 0 },
  ],
};

MODULE_CONTENT.m06 = M06;

// ---------- MODULE 7 CONTENT ----------
const M07 = {
  id: "m07",
  index: "M07",
  title: "FIR Filters",
  tagline: "Where fixed-point (M5) and the MAC structure (M6) converge into an actual, usable DSP building block.",

  theoryHTML: `
    <h2>7.1 — What a FIR filter is</h2>
    <p>A Finite Impulse Response filter computes each output sample as a weighted sum of the current and several
    past input samples:</p>
    ${codeBlock("fir_equation.txt", `y[n] = h[0]*x[n] + h[1]*x[n-1] + h[2]*x[n-2] + ... + h[N-1]*x[n-N+1]`)}
    <p>The <code>h[k]</code> values are the filter's <strong>coefficients</strong> (or "taps") — they entirely
    determine what the filter does (smoothing, edge-detection, etc.). "Finite" refers to the fact that a single
    impulse input only affects the output for exactly <code>N</code> samples, then stops entirely — contrast with
    IIR filters (Module 8), whose feedback means an impulse's effect can, in principle, ring on forever.</p>

    <h2>7.2 — Why FIR, and why it maps so directly to hardware</h2>
    <p>FIR filters are unconditionally stable (no feedback path to go unstable), can be designed with exactly
    linear phase (useful whenever you don't want a filter to distort a signal's timing relationships), and — most
    relevantly for this course — their structure maps almost mechanically onto the MAC building block from Module 6:
    a tapped delay line feeding <code>N</code> multiplies, summed together. If you understand Module 6's MAC, you
    already understand the core of a FIR filter; this module is really about the plumbing around it.</p>

    <h2>7.3 — The tapped delay line</h2>
    <p>Each tap needs access to a progressively older sample. The standard structure is a chain of registers, each
    one clocking in the previous register's value:</p>
    ${codeBlock("tapped_delay_line.vhd", `process (clk)
begin
    if rising_edge(clk) then
        taps(0) <= signed(x_in);          -- newest sample
        for i in 1 to NUM_TAPS-1 loop
            taps(i) <= taps(i-1);          -- everything shifts one position older
        end loop;
    end if;
end process;`)}
    <p>This is the same fundamental idea as Module 2's shift register coursework — a FIR filter's delay line
    genuinely is a shift register, just one you're about to tap for multiplication rather than reading out serially.</p>

    ${viz("firDelayLine", { coeffs: [1, 2, 1] }, {
      title: "ANIMATED — THE TAPPED DELAY LINE, RUNNING",
      caption: "Samples shift right one register per clock, each tap gets multiplied by its coefficient, and everything sums into y[n]. Watch what a single impulse produces on the way out — it's the coefficients themselves, which is exactly the verification trick section 7.6 describes."
    })}

    <h2>7.4 — Generate, formally</h2>
    <p>You've seen <code>for...generate</code> mentioned in passing since Module 1's solution notes — this module
    is where it earns its keep. It lets you instantiate a <em>variable number</em> of identical structures (here,
    one multiplier per tap) based on a generic, rather than hand-writing a fixed number of copies:</p>
    ${codeBlock("generate_syntax.vhd", `gen_mults: for i in 0 to NUM_TAPS-1 generate
    products(i) <= taps(i) * H(i);
end generate gen_mults;`)}
    <p>Change <code>NUM_TAPS</code> from 3 to 51, and this same code correctly instantiates 51 multipliers — no
    hand-editing required. This is what makes a "generic FIR" genuinely reusable, rather than reusable in name only.</p>

    <h2>7.5 — Bit growth for a full filter</h2>
    <p>Each tap's product needs <code>DATA_WIDTH + COEFF_WIDTH</code> bits (Module 5's multiplication rule).
    Summing <code>NUM_TAPS</code> of them needs a little more headroom again — the exact minimum is
    <code>ceil(log2(NUM_TAPS))</code> extra bits, though this module's examples use a simpler, deliberately generous
    rule (one extra bit per tap) to keep the width arithmetic easy to follow without needing the
    <code>ieee.math_real</code> package's logarithm functions. Comfortably safe for any tap count, at the cost of a
    few unused bits — a completely reasonable trade for a teaching example, and one you'd tighten in a
    resource-constrained production design.</p>

    <h2>7.6 — A useful verification trick: the impulse response</h2>
    <p>Feed a FIR filter a single sample of height <code>A</code> (with every other sample zero), and the output
    sequence you get back is <em>literally</em> <code>A</code> times the coefficients themselves, in order — a
    direct consequence of the convolution equation in 7.1 (every term except one drops to zero at each step). This
    is genuinely useful, not just a curiosity: it's an easy way to hand-verify a FIR's correctness without computing
    a full convolution sum, and it's exactly how this module's example and coursework testbenches check themselves.</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: THIS EQUATION IS CONVOLUTION</span>
      If "convolution" is a term you remember from a signals-and-systems course but haven't touched since, this is
      it, made concrete: the FIR equation in 7.1 <em>is</em> the discrete convolution of the input sequence
      <code>x[n]</code> with the coefficient sequence <code>h[k]</code>, usually written <code>y = x * h</code>.
      The intuition worth keeping is "slide the (reversed) coefficient sequence across the input, multiply
      overlapping values, sum" — which is exactly what the tapped delay line in 7.3 does mechanically, one new
      overlap position per clock cycle. Every FIR filter you build in this course is a convolution engine; the
      hardware plumbing is just what it takes to compute that sum continuously, one sample at a time, instead of
      all at once offline.
    </div>

    ${viz("firResponse", {}, {
      title: "INTERACTIVE — COEFFICIENTS SHAPE THE FREQUENCY RESPONSE",
      caption: "Drag the coefficient sliders. The left plot is the impulse response (literally the coefficients); the right is what the filter actually does across frequency. Try making them symmetric vs asymmetric, or all-positive (smoothing/lowpass) vs alternating signs (edge-detecting/highpass)."
    })}

    <h2>7.7 — What this course's examples don't cover (yet)</h2>
    <p>A fully combinational adder-tree summing many wide products has a long critical path — real high-tap-count
    FIR designs pipeline this too (registering between the multiply and sum stages, or building the sum as a
    genuine pipelined tree rather than one combinational process), applying exactly Module 6's pipelining lesson to
    the structure you're building here. Out of scope for this module's coursework, but it's precisely the kind of
    thing the syllabus's capstone module is aimed at.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — WHERE THE COEFFICIENTS ACTUALLY COME FROM</span>
      <p style="margin-bottom:10px;">This module treats <code>h[k]</code> as given — but designing a real filter
      means choosing those coefficients to hit a target frequency response (e.g. "pass 0–1kHz, attenuate above
      4kHz"). Two ideas worth knowing exist even without deriving them here:</p>
      <p style="margin-bottom:10px;"><strong>Linear phase.</strong> A FIR filter with <strong>symmetric</strong>
      coefficients (h[0]=h[N-1], h[1]=h[N-2], and so on — like this module's own [1,2,3,2,1] kernel) has exactly
      linear phase: every frequency component gets delayed by the same amount of time, so the filter reshapes a
      signal's frequency content without distorting its timing relationships. IIR filters (Module 8) generally
      cannot achieve this exactly, which is one of the concrete reasons FIR remains the default choice whenever
      phase distortion matters (audio, communications, instrumentation).</p>
      <p style="margin-bottom:0;"><strong>Design methods.</strong> Real coefficient sets are rarely hand-picked —
      they come from windowed-sinc design (multiplying an ideal, infinite sinc response by a finite window
      function) or optimal equiripple design (the Parks-McClellan / Remez exchange algorithm), both implemented in
      MATLAB's <code>fdatool</code>/<code>designfilt</code> and Vivado's own FIR Compiler IP. This course focuses on
      the RTL structure that executes a coefficient set correctly, not the numerical design of the coefficients
      themselves — worth knowing that boundary exists if you go looking for filter design tools later.</p>
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — Fixed 3-tap FIR, hand-instantiated</h2>
    <p>h = [1, 2, 1], a classic triangular smoothing kernel, written out directly (no generate yet) so the
    structure is easy to follow before it's generalized in Example 2.</p>
    <div class="file-ref">On disk at: <b>modules/07-fir-filters/examples/ex1_fir3_fixed.vhd</b></div>
    ${codeBlock("ex1_fir3_fixed.vhd (core)", `p0 <= x0 * H0;
p1 <= x1 * H1;
p2 <= x2 * H2;

y_s <= resize(p0, 12) + resize(p1, 12) + resize(p2, 12);
y_out <= std_logic_vector(y_s);`)}

    <h2>Example 2 — The same filter, built generically</h2>
    <p>Identical h = [1, 2, 1] behaviour, but tap count, data width, and coefficient width are all generics, and
    the multipliers are instantiated with <code>generate</code> rather than written out by hand.</p>
    <div class="file-ref">
      DUT: <b>modules/07-fir-filters/examples/ex2_fir_generic.vhd</b><br>
      Testbench: <b>modules/07-fir-filters/examples/ex2_fir_generic_tb.vhd</b>
    </div>
    ${codeBlock("ex2_fir_generic.vhd (core)", `gen_mults: for i in 0 to NUM_TAPS-1 generate
    products(i) <= taps(i) * H(i);
end generate gen_mults;

sum_proc: process (products)
    variable acc : signed(SUM_WIDTH-1 downto 0);
begin
    acc := (others => '0');
    for i in 0 to NUM_TAPS-1 loop
        acc := acc + resize(products(i), SUM_WIDTH);
    end loop;
    y_s <= acc;
end process sum_proc;`)}

    ${runCommandsWidget("ex2_fir_generic", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">HOW THE TESTBENCH VERIFIES THIS</span>
      It feeds a single impulse and confirms the output sequence reads out exactly <code>1, 2, 1, 0, 0</code> —
      the coefficients themselves — then a second, taller impulse confirms the same thing scales linearly. Section
      7.6 above is the theory behind why this works as a verification method.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Change Example 2's <code>H</code> constant to a 5-tap kernel of your own choosing (kept symmetric, e.g.
      [1,3,5,3,1]) and re-run its testbench unmodified — the impulse-response check (7.6) should still confirm
      correctness against whatever new coefficients you picked, no testbench edits required. This is exactly the
      "generic FIR, reusable in practice, not just in name" property that Section 7.4 promised.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — 5-tap FIR Filter, h = [1, 2, 3, 2, 1]</h2>
    <p><strong>Target time: ~30 minutes.</strong> The exact same structural pattern as Example 2, reapplied to a
    different (5-tap) kernel — the entity and type declarations are given; you fill in the tapped delay line, the
    generate block, and the summing process.</p>

    <div class="callout warn">
      <span class="callout-label">NAMING NOTE</span>
      This coursework's entity is <code>fir5_triangular</code> — deliberately different from Example 2's
      <code>fir_generic</code>. Two entities sharing a name would collide if both ended up compiled into the same
      library at once.
    </div>

    <h2>Spec</h2>
    <ol>
      <li>Fill in the <code>H</code> constant with the kernel <code>[1, 2, 3, 2, 1]</code>.</li>
      <li>Implement the tapped delay line (identical pattern to Example 2).</li>
      <li>Implement the per-tap multiplies via <code>generate</code> (identical pattern to Example 2).</li>
      <li>Implement the summing process (identical pattern to Example 2).</li>
    </ol>
    <p>All the width arithmetic (<code>PROD_WIDTH</code>, <code>SUM_WIDTH</code>, the port width formula) is
    already given and correctly generalizes to 5 taps — you shouldn't need to touch it.</p>

    <div class="file-ref">
      Skeleton to edit: <b>modules/07-fir-filters/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/07-fir-filters/coursework/coursework_tb.vhd</b>
    </div>

    ${runCommandsWidget("coursework_m07", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="coeffs"></span><span>H constant correctly holds [1, 2, 3, 2, 1]</span></div>
      <div class="check-item"><span class="check-box" data-item="delayline"></span><span>tapped delay line shifts correctly on every clock edge</span></div>
      <div class="check-item"><span class="check-box" data-item="generate"></span><span>generate block instantiates all 5 multiplies</span></div>
      <div class="check-item"><span class="check-box" data-item="sum"></span><span>summing process correctly totals all 5 products</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/07-fir-filters/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Notice that [1, 2, 3, 2, 1] is symmetric: h[0]=h[4] and h[1]=h[3]. That means <code>taps(0)+taps(4)</code> and
      <code>taps(1)+taps(3)</code> can each be added <em>first</em>, then multiplied by the shared coefficient just
      once — 3 multiplies instead of 5, for an identical result. Try rewriting your generate block this way (you'll
      need one plain adder ahead of two of the multipliers, and a lone pass-through for the centre tap) and confirm
      the existing testbench still passes unmodified. This "add-before-multiply" restructuring is exactly what a
      DSP48 slice's built-in pre-adder (Module 6) is designed to do in hardware, and it's the core idea Module 15's
      resource-shared filter builds on directly.
    </div>
  `,

  quiz: [
    { q: "In the FIR equation y[n] = h[0]x[n] + h[1]x[n-1] + ... + h[N-1]x[n-N+1], what do the h[k] values represent?", options: [
        "Delay register widths", 
        "The filter's coefficients (taps) — they determine what the filter does",
        "Clock cycle counts",
        "Input sample indices"
      ], correct: 1 },
    { q: "Why is it called a Finite Impulse Response filter specifically?", options: [
        "Because it can only process a finite number of samples total, ever",
        "Because a single impulse input affects the output for exactly N samples, then stops entirely — unlike IIR filters, whose feedback can ring on indefinitely",
        "Because the filter coefficients must be finite (non-infinite) numbers",
        "It's an arbitrary historical name with no technical meaning"
      ], correct: 1 },
    { q: "What does `for i in 0 to NUM_TAPS-1 generate ... end generate;` actually do?", options: [
        "Runs a loop once, at simulation time, like a process's for loop",
        "Instantiates a variable number of identical hardware structures at elaboration time, based on a generic — e.g. one multiplier per tap, however many taps there are",
        "Only works in testbenches, never synthesizable RTL",
        "Generates random test vectors automatically"
      ], correct: 1 },
    { q: "Why does feeding a FIR filter a single impulse (one nonzero sample, rest zero) make for a useful testbench technique?", options: [
        "It doesn't actually test anything meaningful",
        "The resulting output sequence is literally the filter's own coefficients (scaled by the impulse height) — an easy way to verify correctness without computing a full convolution by hand",
        "It only works for IIR filters, not FIR",
        "It tests the clock generator, not the filter itself"
      ], correct: 1 },
    { q: "This module's examples widen the summing stage by a generous 'one extra bit per tap' rather than the tighter ceil(log2(NUM_TAPS)) bound. Why?", options: [
        "The tighter bound is actually impossible to compute in VHDL",
        "It's simpler to reason about without needing ieee.math_real's logarithm functions, at the small cost of a few unused bits — a reasonable trade for a teaching example",
        "It's required by the IEEE numeric_std standard",
        "It makes the filter run at a higher clock frequency"
      ], correct: 1 },
    { q: "(Stretch) A FIR filter's coefficients are symmetric (h[0]=h[N-1], h[1]=h[N-2], etc). What optimization does this enable?", options: [
        "Adding the two input samples that share a coefficient together BEFORE multiplying, halving the number of multipliers needed for the same result",
        "It has no practical benefit — symmetry is only a mathematical curiosity",
        "It allows the filter to skip the summing stage entirely",
        "It doubles the required clock frequency"
      ], correct: 0 },
  ],
};

MODULE_CONTENT.m07 = M07;

// ---------- MODULE 8 CONTENT ----------
const M08 = {
  id: "m08",
  index: "M08",
  title: "IIR Filters & Stability",
  tagline: "The first filter with real feedback — and the first module where getting the math wrong doesn't just give a bad answer, it can genuinely blow up.",

  theoryHTML: `
    <h2>8.1 — What makes a filter "IIR"</h2>
    <p>An Infinite Impulse Response filter's output depends on past <em>outputs</em> as well as past inputs:</p>
    ${codeBlock("iir_equation.txt", `y[n] = b0*x[n] + b1*x[n-1] + ... - a1*y[n-1] - a2*y[n-2] - ...`)}
    <p>That <code>y[n-1]</code> term — feedback — is the entire difference from Module 7's FIR filters, and it
    changes everything. A single impulse into an IIR filter can, in principle, ring on forever (hence "infinite"),
    because each output partly depends on the previous one, which depended on the one before that, indefinitely.</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: READING x[n] / y[n-1] NOTATION</span>
      If the bracket notation feels unfamiliar after a while away from it: <code>x[n]</code> just means "the input
      sample at the current clock cycle," and <code>x[n-1]</code> means "the input sample from one clock cycle ago"
      — <code>n</code> is simply a sample counter, not a physical time value. This is exactly the same idea as
      Module 2's shift register (each stage holds an progressively older sample) and Module 7's tapped delay line —
      the only new piece here is that the equation now also reaches backward into its own <em>output</em> history
      (<code>y[n-1]</code>, <code>y[n-2]</code>, ...), which requires a register on the output path feeding back
      into the same computation that produced it, rather than a separate delay line for inputs only.
    </div>

    <h2>8.2 — Why bother with IIR at all</h2>
    <p>The payoff: IIR filters can achieve a given frequency response using dramatically fewer coefficients (and
    therefore fewer multipliers) than an equivalent FIR filter would need. The cost: stability is no longer
    automatic. Module 7 never had to think about this — FIR filters are unconditionally stable by construction, no
    feedback path to go wrong. IIR filters can genuinely diverge if you're not careful, which is exactly this
    module's central concern.</p>

    <h2>8.3 — A multiplier-free stable IIR: the leaky integrator</h2>
    <p>This module's Example 1 uses a genuinely common, hardware-cheap structure — no multiplier needed at all:</p>
    ${codeBlock("leaky_integrator_eq.txt", `y[n] = y[n-1] + (x[n] - y[n-1]) >> SHIFT`)}
    <p>Each cycle, <code>y</code> moves a <code>SHIFT</code>-determined fraction of the remaining distance toward
    <code>x</code> — classic exponential smoothing. Because the feedback "gain" here is strictly less than 1 (a
    right-shift by any positive amount always shrinks the difference), this filter is guaranteed to converge,
    never diverge, for any input.</p>

    ${viz("iirStability", {}, {
      title: "INTERACTIVE — THE POLE, AND WHAT IT DOES TO THE RESPONSE",
      caption: "Move SHIFT and watch both plots at once: the step response settles at a different speed, and the pole slides along the real axis. Larger SHIFT pushes the pole toward z=1 — smoother and slower. Reach z=1 exactly and you have Example 2's unstable accumulator, which never settles at all."
    })}

    <h2>8.4 — What instability actually looks like</h2>
    <p>Example 2 shows the other side, deliberately: <code>y[n] = y[n-1] + x[n]</code>, with an implicit feedback
    gain of exactly 1 — nothing pulling it back toward a stable value. For any nonzero constant input, this grows
    without bound. In a fixed-width register, "without bound" doesn't mean an error or a warning — it means the
    exact same silent wraparound danger from Module 2's counter, now happening because of a poorly-designed filter
    rather than an intentionally free-running count.</p>

    <div class="callout warn">
      <span class="callout-label">A REAL, PRACTICAL DANGER</span>
      This isn't just a toy concern. Quantizing an IIR filter's coefficients for fixed-point hardware can push a
      filter that was comfortably stable in ideal (infinite-precision) math into instability, or introduce small
      persistent oscillations called <strong>limit cycles</strong> even with zero input — a genuine, well-documented
      fixed-point IIR gotcha, in the same family as this course's earlier flagged corner cases (Module 5's -1x-1
      multiply, Module 2's counter wraparound).
    </div>

    <h2>8.5 — Direct Form I vs Direct Form II</h2>
    <p>Two standard ways to structure a general IIR filter. <strong>Direct Form I</strong> keeps entirely separate
    delay lines for the feedforward (x) and feedback (y) paths:</p>
    ${codeBlock("direct_form_1_concept.vhd", `-- Direct Form I (conceptual) — separate delay lines for x and y
-- feedforward: x[n], x[n-1], x[n-2], ... each needs its own register
-- feedback:    y[n-1], y[n-2], ...      each ALSO needs its own register`)}
    <p><strong>Direct Form II</strong> observes that, mathematically, you can rearrange the computation so both
    paths share a <em>single</em> delay line — for a 2nd-order filter, that's the difference between needing 4
    delay registers (DF-I) and needing just 2 (DF-II). This is a genuine resource-saving restructuring, not just an
    academic alternative — worth knowing the name and the idea exists, even though this module's worked examples
    stick to simpler 1st-order structures where the distinction doesn't yet bite.</p>

    <h2>8.6 — Rounding inside the feedback loop</h2>
    <p>Recall Module 7's FIR filters only ever needed to round <em>once</em>, at the very final output. IIR is
    different: <code>y[n-1]</code> is a genuinely <strong>stored</strong> register value that feeds back into the
    next calculation — it must already be at its final, fixed width before that happens. You can't defer rounding
    to "the end" the way FIR could, because for IIR, there effectively isn't a single end; every cycle's output
    becomes part of the next cycle's input.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — STABILITY IN TERMS OF POLES</span>
      <p style="margin-bottom:10px;">The rigorous version of "is this filter stable" comes from the z-transform:
      write the filter's transfer function <code>H(z)</code> as a ratio of polynomials in <code>z</code>, and its
      <strong>poles</strong> (the roots of the denominator) determine stability. A causal IIR filter is stable if
      and only if every pole lies strictly <strong>inside the unit circle</strong> in the complex z-plane (magnitude
      &lt; 1). This module's leaky integrator has exactly one pole, at <code>z = 1 - 2^(-SHIFT)</code> — always
      inside the unit circle for any positive SHIFT, which is the formal reason Example 1 is guaranteed stable.</p>
      <p style="margin-bottom:0;">Example 2's unstable accumulator, by contrast, has its pole sitting exactly
      <em>on</em> the unit circle (<code>z = 1</code>) — the marginal, "any nonzero constant input grows forever"
      case this module demonstrates directly. Fixed-point coefficient quantization (8.4's warning callout) is
      dangerous precisely because rounding a coefficient can nudge a pole from just inside the unit circle to just
      outside it, without the design ever "looking" unstable in the original, infinite-precision math.</p>
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — Stable: the leaky integrator</h2>
    <p>A genuinely common, multiplier-free 1st-order IIR lowpass filter. The first entity in this course with real
    feedback — <code>y[n-1]</code> directly used to compute <code>y[n]</code>.</p>
    <div class="file-ref">On disk at: <b>modules/08-iir-filters/examples/ex1_iir_leaky_integrator.vhd</b></div>
    ${codeBlock("ex1_iir_leaky_integrator.vhd (core)", `diff    <= resize(x_s, DATA_WIDTH+1) - y_reg;
shifted <= shift_right(diff, SHIFT);

process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            y_reg <= (others => '0');
        else
            y_reg <= y_reg + shifted;
        end if;
    end if;
end process;`)}

    ${runCommandsWidget("ex1_iir_leaky", "Simulate this example")}

    <h2>Example 2 — Unstable: the pure accumulator</h2>
    <p>The deliberate cautionary counterpart: feedback gain of exactly 1, nothing pulling it back. Deliberately
    small (5-bit) width so you can watch it wrap around within a handful of cycles.</p>
    <div class="file-ref">On disk at: <b>modules/08-iir-filters/examples/ex2_iir_unstable_accumulator.vhd</b></div>
    ${codeBlock("ex2_iir_unstable_accumulator.vhd (core)", `process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            y_reg <= (others => '0');
        else
            y_reg <= y_reg + x_s;  -- no resize, no headroom — WILL wrap
        end if;
    end if;
end process;`)}

    ${runCommandsWidget("ex2_iir_unstable", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">RUN BOTH, BACK TO BACK</span>
      Worth doing deliberately: run Example 1 and Example 2 one after another and watch how differently they behave
      for a similar constant input — one settles, one grows until it wraps. That contrast is section 8.2's whole
      point, made visible rather than just asserted.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Try several different values of <code>SHIFT</code> on Example 1 (say 2, 4, and 8) against the same step input,
      and compare how quickly <code>y</code> approaches the input value in each case. A larger SHIFT means a smaller
      feedback fraction each cycle — a pole closer to <code>z = 1</code> (see the theory tab) — which should settle
      noticeably slower. This is the leaky integrator's version of a "time constant," directly tunable by a single
      generic.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Saturating Accumulator</h2>
    <p><strong>Target time: ~30 minutes.</strong> Takes Example 2's unstable accumulator and adds saturation,
    reusing Module 5's saturating-adder technique — now applied inside a feedback loop rather than to two
    independent inputs.</p>

    <div class="callout warn">
      <span class="callout-label">IMPORTANT NUANCE — READ BEFORE STARTING</span>
      Saturating this accumulator does <strong>not</strong> make it stable in the true DSP sense. It only prevents
      the dangerous silent-wraparound glitch from Example 2 — the value gets safely stuck at the rail instead of
      flipping to a huge value of the opposite sign. A filter that needs genuine stability should still be designed
      with feedback gain below 1 (like Example 1). Saturation is a safety net, not a design strategy — this
      exercise is about the technique, not a recommendation to build unstable filters on purpose.
    </div>

    <h2>Spec</h2>
    <p>Same saturation logic as Module 5's coursework — max/min clamping around a wide sum used only to detect
    overflow — but now writing back into the feedback register <code>y_reg</code> instead of a plain combinational
    output. The wide sum (<code>sum_wide</code>, combining the current <code>y_reg</code> and <code>x_in</code>) is
    given; implement the clamping.</p>

    <div class="file-ref">
      Skeleton to edit: <b>modules/08-iir-filters/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/08-iir-filters/coursework/coursework_tb.vhd</b>
    </div>

    ${runCommandsWidget("coursework_m08", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="normal"></span><span>in-range accumulation passes through correctly</span></div>
      <div class="check-item"><span class="check-box" data-item="possat"></span><span>positive overflow correctly saturates to the max value</span></div>
      <div class="check-item"><span class="check-box" data-item="staysat"></span><span>stays saturated on repeated overflowing input</span></div>
      <div class="check-item"><span class="check-box" data-item="recover"></span><span>correctly leaves saturation once back in range, and negative saturation also works</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/08-iir-filters/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Combine this coursework with Example 1: add a genuine feedback-gain-below-1 term (a right-shifted difference,
      exactly like the leaky integrator) alongside your saturation logic, so the design is BOTH genuinely stable
      (by construction, per the theory tab's pole discussion) AND protected against any transient fixed-point
      overflow on the way there. Confirm both properties hold — settles to a steady value for a constant input, and
      never wraps even with an aggressively large input step.
    </div>
  `,

  quiz: [
    { q: "What is the defining structural difference between an IIR filter and a FIR filter?", options: [
        "IIR filters use multipliers; FIR filters never do",
        "An IIR filter's output depends on past OUTPUTS (feedback), not just past inputs — a FIR filter only ever looks at past inputs",
        "IIR filters can only be 1st-order; FIR filters can be any order",
        "There's no real structural difference, just different names for the same thing"
      ], correct: 1 },
    { q: "Why is Example 1's leaky integrator guaranteed to converge (never diverge) for any input?", options: [
        "Because it uses a multiplier instead of a shift",
        "Because its feedback 'gain' (the effect of y[n-1] on y[n]) is strictly less than 1 — a right-shift always shrinks the difference between x and y",
        "Because DATA_WIDTH is set to 8 bits specifically",
        "Convergence isn't actually guaranteed — it depends on the specific input values"
      ], correct: 1 },
    { q: "What's the practical difference between Direct Form I and Direct Form II for implementing a general IIR filter?", options: [
        "They compute genuinely different mathematical results",
        "DF-II restructures the computation so the feedforward and feedback paths can share a single delay line, needing fewer registers than DF-I's separate delay lines for the same filter order",
        "DF-I is only for FIR filters; DF-II is only for IIR filters",
        "There's no difference — the names are interchangeable"
      ], correct: 1 },
    { q: "Why can't an IIR filter defer rounding to 'the very end,' the way Module 7's FIR filters could?", options: [
        "IIR filters don't actually need any rounding at all",
        "y[n-1] is a genuinely stored register value that feeds back into the NEXT calculation, so it must already be at its final width before that happens — there isn't a single 'end' the way there is for a one-shot FIR sum",
        "Rounding is illegal inside any process with feedback, as a VHDL language rule",
        "This only matters for Direct Form II, never Direct Form I"
      ], correct: 1 },
    { q: "In the coursework, why doesn't saturating the accumulator make it a genuinely stable filter?", options: [
        "It does make it fully stable — saturation and stability are the same thing",
        "Saturation only prevents the dangerous wraparound glitch by clamping at the rails; it doesn't address the underlying issue that feedback gain of 1 has nothing pulling the value back toward a settled value",
        "Saturating logic is not synthesizable, so it wouldn't work on real hardware anyway",
        "Saturation actually makes instability worse, not better"
      ], correct: 1 },
    { q: "(Stretch) In z-transform terms, a causal IIR filter is stable if and only if:", options: [
        "Every pole of its transfer function lies strictly inside the unit circle (magnitude < 1)",
        "It has no zeros at all",
        "All its coefficients are positive",
        "It uses Direct Form II rather than Direct Form I"
      ], correct: 0 },
  ],
};

MODULE_CONTENT.m08 = M08;

// ---------- MODULE 9 CONTENT ----------
const M09 = {
  id: "m09",
  index: "M09",
  title: "CIC Filters (Decimation/Interpolation)",
  tagline: "Rate-change filtering with zero multipliers — and a direct callback to Module 8's 'unstable' accumulator, now used deliberately.",

  theoryHTML: `
    <h2>9.1 — What CIC filters are for</h2>
    <p><strong>Cascaded Integrator-Comb</strong> filters exist for one specific, very common job: changing a
    signal's sample rate by a large factor — decimation (reducing the rate, e.g. after an oversampling ADC) or
    interpolation (increasing it, e.g. before a DAC) — as cheaply as possible in hardware. The defining feature:
    <strong>no multipliers at all</strong>. Just adders, subtractors, and delay registers. For large rate changes
    (64x, 256x, or more), an equivalent multiplier-based FIR would need an impractically large number of taps — CIC
    achieves the same job with dramatically less hardware.</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: DECIMATION AND INTERPOLATION, PLAINLY</span>
      <strong>Decimation</strong> just means throwing away samples to lower the sample rate — e.g. keeping only
      every 4th sample turns a 400kHz stream into 100kHz. <strong>Interpolation</strong> is the reverse: manufacturing
      extra samples in between existing ones to raise the sample rate. Both show up constantly in real systems: an
      ADC is often deliberately run much faster than needed (oversampling) because it's easier to filter well at a
      high rate and then decimate down, and a DAC often needs samples supplied faster than your processing rate, so
      you interpolate up to it first. This module focuses on decimation; interpolation uses the same
      integrator/comb building blocks, just in the opposite order around the rate change.
    </div>

    <h2>9.2 — The structure: integrators, a rate change, then combs</h2>
    <p>A CIC filter is <code>N</code> <strong>integrator</strong> stages (running at the high/input rate), followed
    by the rate change itself, followed by <code>N</code> matching <strong>comb</strong> (differentiator) stages
    (running at the low/output rate, for decimation). Each integrator is exactly
    <code>y[n] = y[n-1] + x[n]</code> — literally Module 8's "unstable" accumulator, reused deliberately here. Each
    comb stage is <code>y[n] = x[n] - x[n-M]</code>, a simple subtraction against a delayed copy.</p>

    <div class="callout">
      <span class="callout-label">THE MODULE 8 CALLBACK, MADE PRECISE</span>
      An individual integrator stage genuinely is unbounded on its own, exactly like Module 8's cautionary example —
      but a CIC filter always pairs every integrator with a matching comb stage after the rate change, which brings
      the growth back down. The overall cascade is a proper, bounded, stable filter, even though its individual
      pieces look exactly like the "don't do this alone" example from last module. Context matters: the same
      building block is dangerous in isolation and perfectly fine as part of a complete, balanced structure.
    </div>

    <h2>9.3 — Decimation: keeping only every R'th sample</h2>
    <p>Decimating by a factor <code>R</code> means discarding all but every <code>R</code>'th sample — in hardware,
    a simple counter (Module 2's familiar pattern) that produces a single-cycle pulse every <code>R</code> cycles,
    used to gate whether the comb stage actually updates this cycle. This is also where this module reuses Module
    6's <code>valid</code> convention again: the comb stage's output is only meaningful on the cycles that pulse
    fires, so a <code>valid_out</code> signal — high exactly on those cycles — tells downstream logic when to
    actually pay attention.</p>

    ${viz("cicDecimate", {}, {
      title: "ANIMATED — DECIMATE BY 4, WITH THE BOXCAR CHECK",
      caption: "Input arrives every cycle; valid_out only pulses once every R=4. Watch the integrator climb without bound (Module 8's 'unstable' accumulator, deliberately) while the comb stage subtracts it back down — and notice each output is just the plain sum of the last 4 inputs."
    })}

    <h2>9.4 — A useful shortcut for verification: the boxcar equivalence</h2>
    <p>A single-stage (N=1) CIC decimator is mathematically identical to a simple <code>R</code>-point "boxcar"
    sum — each output equals the plain sum of the <code>R</code> input samples since the last output. This isn't
    just a curiosity: it gives you (and this module's testbenches) an independent way to check a CIC decimator's
    correctness without tracing every integrator/comb register by hand — just sum groups of <code>R</code> inputs
    and compare.</p>

    <h2>9.5 — Bit growth in a CIC filter</h2>
    <p>Because integrators accumulate without individually bounding themselves, CIC register widths need real
    headroom — the standard reference (Hogenauer's classic analysis) gives an exact formula,
    <code>N * log2(R * M)</code> extra bits beyond the input width. This module's examples use generously wide
    accumulators rather than computing that tight bound precisely — the same "safety over tightness where exact
    verification is hard" choice made in Module 7's FIR width formula.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — PASSBAND DROOP AND COMPENSATION</span>
      A CIC filter's frequency response isn't flat across its passband — it has a characteristic <code>sinc^N</code>
      shape that droops noticeably as you approach the edge of the band you actually care about, worse for higher
      <code>N</code> (more stages) and higher decimation ratios. Real designs typically follow a CIC decimator with
      a small compensation FIR filter — a short filter (reusing Module 7's structure directly) whose response is
      shaped to be the inverse of the droop, flattening the combined passband back out. Worth knowing this exists as
      a standard pairing (CIC for the heavy rate change, a short FIR for cleanup) even though this module's
      coursework stops at the bare CIC stage itself.
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — Cascaded integrator stages</h2>
    <p>Two integrators chained — each one exactly Module 8's unstable accumulator, deliberately reused. On their
    own these grow without bound; that's expected and fine, since a real CIC always pairs them with comb stages.</p>
    <div class="file-ref">On disk at: <b>modules/09-cic-filters/examples/ex1_cic_integrator_cascade.vhd</b></div>
    ${codeBlock("ex1_cic_integrator_cascade.vhd (core)", `process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            integrator1 <= (others => '0');
            integrator2 <= (others => '0');
        else
            integrator1 <= integrator1 + resize(x_s, ACC_WIDTH);
            integrator2 <= integrator2 + integrator1;  -- stage 2 integrates stage 1's output
        end if;
    end if;
end process;`)}

    <h2>Example 2 — A single comb (differentiator) stage</h2>
    <p><code>y[n] = x[n] - x[n-1]</code> — structurally just a 1-deep delay line feeding a subtraction, the same
    delay-line pattern from Modules 2 and 7.</p>
    <div class="file-ref">On disk at: <b>modules/09-cic-filters/examples/ex2_cic_comb.vhd</b></div>
    ${codeBlock("ex2_cic_comb.vhd (core)", `process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            x_prev <= (others => '0');
        else
            x_prev <= x_s;
        end if;
    end if;
end process;

y_s <= resize(x_s, DATA_WIDTH+1) - resize(x_prev, DATA_WIDTH+1);`)}

    <div class="callout">
      <span class="callout-label">HOW THESE COMBINE</span>
      Neither example alone is a complete, meaningful filter — Example 1 grows forever, Example 2 needs something
      meaningful feeding it. The coursework combines both, through an actual rate change, into a genuinely complete
      CIC decimator.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Chain a third integrator stage onto Example 1 (integrator3, fed from integrator2's output, same pattern) and
      watch how much faster it grows for the same input compared to the 2-stage version — each additional stage
      makes the required register headroom (section 9.5's formula) grow accordingly. This is the concrete hardware
      cost behind choosing a higher CIC order N for better attenuation.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Single-Stage CIC Decimator (R=4)</h2>
    <p><strong>Target time: ~30 minutes.</strong> One integrator, a decimate-by-4 rate change, one comb stage — a
    complete, minimal CIC filter.</p>

    <div class="callout">
      <span class="callout-label">SANITY-CHECK YOURSELF WITH THE BOXCAR EQUIVALENCE</span>
      Per section 9.4: with R=4 and inputs 1,2,3,4 then 5,6,7,8, the two outputs should simply be
      1+2+3+4=10 and 5+6+7+8=26. If your own hand-trace doesn't match that, look there before assuming the
      testbench is wrong.
    </div>

    <h2>Spec</h2>
    <p>Inside the given process's <code>else</code> branch (after the reset check), on every clock cycle:</p>
    <ol>
      <li>Compute <code>new_integrator</code> (a variable) as the current integrator plus this cycle's input.</li>
      <li>Schedule <code>integrator &lt;= new_integrator</code>.</li>
      <li>If this is the <code>R</code>'th sample since the last output (<code>decim_count = R-1</code>): reset
      <code>decim_count</code>, compute the comb output (<code>new_integrator - comb_prev</code>) into
      <code>y_reg</code>, update <code>comb_prev</code> to <code>new_integrator</code>, and pulse
      <code>valid_reg</code> high.</li>
      <li>Otherwise: increment <code>decim_count</code> and hold <code>valid_reg</code> low.</li>
    </ol>

    <div class="callout warn">
      <span class="callout-label">WHY A VARIABLE HERE</span>
      <code>new_integrator</code> is deliberately a variable, not a signal — you need its NEW value usable
      immediately, in the same process execution, for the comb calculation. A signal wouldn't give you that (Module
      2's core lesson, reapplied in a genuinely useful place this time).
    </div>

    <div class="file-ref">
      Skeleton to edit: <b>modules/09-cic-filters/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/09-cic-filters/coursework/coursework_tb.vhd</b>
    </div>

    ${runCommandsWidget("coursework_m09", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="integrator"></span><span>integrator accumulates every cycle, unconditionally</span></div>
      <div class="check-item"><span class="check-box" data-item="counter"></span><span>decimation counter correctly wraps every R cycles</span></div>
      <div class="check-item"><span class="check-box" data-item="comb"></span><span>comb output correctly computed only on decimated cycles</span></div>
      <div class="check-item"><span class="check-box" data-item="valid"></span><span>valid_out pulses high exactly on decimated cycles, low otherwise</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/09-cic-filters/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Extend your single-stage decimator to N=2: add a second integrator (fed by the first, same pattern as Example
      1) ahead of the rate change, and a second comb stage (fed by the first comb's output) after it. Re-derive the
      expected boxcar-style hand-check for a couple of R=4 test vectors before running the testbench — with two
      cascaded stages the simple "sum of R inputs" shortcut from 9.4 no longer applies directly, which is itself a
      useful thing to notice.
    </div>
  `,

  quiz: [
    { q: "What is the single biggest practical advantage of a CIC filter over an equivalent FIR filter for large rate changes?", options: [
        "CIC filters have better frequency response in every case",
        "CIC filters need NO multipliers at all — just adders, subtractors, and delay registers — dramatically cheaper for large decimation/interpolation ratios",
        "CIC filters are always more accurate than FIR filters",
        "CIC filters don't require any clock"
      ], correct: 1 },
    { q: "An individual CIC integrator stage, on its own, is structurally identical to which earlier example in this course?", options: [
        "Module 7's FIR filter",
        "Module 8's deliberately UNSTABLE accumulator (y[n] = y[n-1] + x[n])",
        "Module 5's saturating adder",
        "Module 3's Moore FSM"
      ], correct: 1 },
    { q: "Why is it acceptable for individual CIC integrator stages to be unbounded, given Module 8 flagged exactly this as dangerous?", options: [
        "It's actually never acceptable — this is a bug in real CIC filters",
        "Because every integrator is always paired with a matching comb stage after the rate change, which brings the growth back down — the overall cascade is bounded even though individual pieces aren't",
        "CIC integrators use a different, safer kind of addition than Module 8's example",
        "The growth doesn't matter because CIC filters don't use clocked registers"
      ], correct: 1 },
    { q: "What does the 'boxcar equivalence' say about a single-stage (N=1) CIC decimator?", options: [
        "It has no useful mathematical interpretation",
        "It's mathematically identical to a simple R-point sum of consecutive input samples — useful as an independent way to verify correctness",
        "It only applies to interpolation, never decimation",
        "It's only true for R=4 specifically"
      ], correct: 1 },
    { q: "In the coursework, why is `new_integrator` declared as a variable rather than a signal?", options: [
        "Variables are required inside any process with an if/else structure",
        "Its new value is needed immediately, within the same process execution, for the comb calculation — a signal wouldn't reflect its new value until the process next suspends",
        "Signals cannot be used with the numeric_std signed type",
        "There's no real reason — either would work identically"
      ], correct: 1 },
    { q: "(Stretch) Why do real CIC decimator designs often follow the CIC stage with a short compensation FIR filter?", options: [
        "To flatten out the CIC's characteristic sinc^N passband droop, which worsens with higher order N and higher decimation ratios",
        "Because CIC filters cannot perform decimation on their own",
        "To add multipliers back in for no functional reason",
        "Compensation filters are only needed for interpolation, never decimation"
      ], correct: 0 },
  ],
};

MODULE_CONTENT.m09 = M09;

// ---------- MODULE 10 CONTENT ----------
const M10 = {
  id: "m10",
  index: "M10",
  title: "CORDIC & FFT Concepts",
  tagline: "The last DSP Core module: multiplier-free trigonometry, and the algorithm underneath every spectrum analyzer — built directly on Module 5's frequency-domain theory.",

  theoryHTML: `
    <h2>10.1 — CORDIC: trigonometry with no multiplier</h2>
    <p><strong>CORDIC</strong> (COordinate Rotation DIgital Computer) computes rotations, sin/cos, magnitude, and
    phase — using only shifts and adds, continuing the "no multiplier" theme from Module 8's leaky integrator and
    Module 9's CIC filters. The core idea: rotating a vector by a large angle is hard, but rotating it by a
    <em>known, small</em> angle is easy if that angle is chosen so the rotation only needs a shift and an add.
    CORDIC decomposes any target rotation into a sequence of these easy micro-rotations.</p>

    <h2>10.2 — The iteration</h2>
    <p>Each CORDIC stage rotates a vector <code>(x, y)</code> by <code>arctan(2⁻ⁱ)</code>, where <code>i</code> is
    the iteration index:</p>
    ${codeBlock("cordic_iteration.txt", `x[i+1] = x[i] - d[i]·y[i]·2⁻ⁱ
y[i+1] = y[i] + d[i]·x[i]·2⁻ⁱ

where d[i] = +1 or -1 (which direction to rotate this step)`)}
    <p><code>2⁻ⁱ</code> is exactly a right-shift by <code>i</code> bits — no multiplier needed, ever. Chain enough
    of these stages together (each with a smaller angle than the last: 45°, 26.57°, 14.04°, 7.13°, 3.58°...) and you
    can converge on essentially any target angle, to whatever precision you have stages for. This module's Example 1
    is exactly the <code>i=0</code> stage (45°); Example 2 chains it with <code>i=1</code>; the coursework adds a
    third.</p>

    ${viz("cordic", {}, {
      title: "INTERACTIVE — WATCH CORDIC CONVERGE ON AN ANGLE",
      caption: "Pick a target angle, then press STEP repeatedly. Each iteration rotates by a smaller fixed angle (45°, 26.57°, 14.04°…), choosing direction by the sign of the remaining error — and every one is just a shift and an add. Notice the vector also getting longer: that's the CORDIC gain accumulating."
    })}

    <h2>10.3 — Two modes: rotation and vectoring</h2>
    <p>In <strong>rotation mode</strong>, you supply a target angle (as an accumulating angle register that starts
    at the target and is driven toward zero — <code>d[i]</code> is chosen each step based on that register's sign),
    and CORDIC rotates your input vector by that angle — useful for directly computing <code>sin(θ)</code> and
    <code>cos(θ)</code> from a starting vector of <code>(1, 0)</code>. In <strong>vectoring mode</strong>, you
    instead drive the vector's own <code>y</code> component toward zero, and read off the accumulated rotation
    angle at the end — useful for computing magnitude and phase of a vector (equivalently: converting rectangular
    I/Q data to polar form), a genuinely common DSP task. This module's examples all use fixed, pre-chosen
    <code>d[i]</code> sequences (simpler to verify by hand) rather than a live angle-driven rotation-mode register —
    worth knowing that's the simplification being made here.</p>

    <h2>10.4 — The gain factor</h2>
    <p>Each stage doesn't just rotate — it also scales the vector's magnitude up slightly (by
    <code>1/cos(arctan(2⁻ⁱ))</code> per stage), since the pure shift-and-add operation isn't a perfect
    magnitude-preserving rotation on its own. Across many stages this converges to a constant
    <strong>CORDIC gain</strong> <code>K ≈ 1.647</code>. Real implementations either pre-scale the input by
    <code>1/K</code> before rotating, or post-scale the final output — this module's examples deliberately don't
    correct for it, so you can see the gain accumulating directly in the testbench's expected magnitudes.</p>

    <div class="callout warn">
      <span class="callout-label">TRUNCATION IN A NEW CONTEXT</span>
      Because <code>arctan(2⁻ⁱ)</code> is irrational, exact bit-for-bit verification against "ideal" trigonometry
      is only possible when a stage's shift happens to divide evenly (true for this module's first two stages, not
      the third) — otherwise you get the same small truncation bias from Module 5, now visible in a trigonometric
      context rather than a simple multiply. Worth reading the coursework's comments on this once you get there.
    </div>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: WHAT e^(-j·2π·k·n/N) ACTUALLY MEANS</span>
      If complex exponentials feel rusty: <strong>Euler's formula</strong> says <code>e^(jθ) = cos(θ) + j·sin(θ)</code>
      — a complex exponential is just a compact way of writing "a point on the unit circle at angle θ." So
      <code>e^(-j·2π·k·n/N)</code> is nothing more exotic than a specific cosine/sine pair (a "twiddle factor") whose
      angle depends on which frequency bin <code>k</code> and which sample <code>n</code> you're looking at.
      Multiplying a sample by one of these and summing across all <code>n</code> is, mechanically, just correlating
      your signal against a cosine and sine wave of a candidate frequency and seeing how well they line up — the
      same underlying idea as sweeping a lock-in amplifier, just computed for every frequency bin at once. CORDIC
      (10.1–10.4) is directly relevant here too: it's a genuine hardware technique for generating exactly these
      sin/cos values without a multiplier.
    </div>

    <h2>10.5 — The FFT: making the DTFT computationally tractable</h2>
    <p>Module 5 introduced the frequency response as evaluating the z-transform on the unit circle. The
    <strong>Discrete Fourier Transform (DFT)</strong> is the practical, finite version of that idea — given
    <code>N</code> samples, it computes <code>N</code> frequency-domain values directly:</p>
    ${codeBlock("dft_equation.txt", `X[k] = Σ x[n]·e^(-j·2π·k·n/N)    for n = 0 to N-1`)}
    <p>Computed directly, this is <code>O(N²)</code> — for every one of <code>N</code> output frequencies, you sum
    <code>N</code> terms. For a 1024-point transform, that's over a million complex multiplies. The
    <strong>Fast Fourier Transform (FFT)</strong> is not a different, approximate answer — it's the exact same DFT
    result, computed in <code>O(N log N)</code> instead, by exploiting symmetry in the twiddle factors
    (<code>e^(-j·2π·k·n/N)</code>) to avoid massive redundant computation.</p>

    <h2>10.6 — Radix-2 decimation-in-time, and the butterfly</h2>
    <p>The classic FFT algorithm (Cooley-Tukey, radix-2 decimation-in-time) recursively splits an <code>N</code>-point
    DFT into two <code>N/2</code>-point DFTs — one over the even-indexed samples, one over the odd-indexed samples —
    then recombines them. Recursing all the way down gives a network of simple 2-input, 2-output combining
    operations called <strong>butterflies</strong>:</p>
    ${codeBlock("butterfly_concept.txt", `A' = A + W·B
B' = A - W·B

(W is a "twiddle factor" — one of the complex e^(-j·2π·k/N) constants)`)}
    <p>Each butterfly is genuinely simple — one complex multiply, one add, one subtract — and a full FFT is just
    <code>log2(N)</code> layers of these butterflies wired together in a specific, structured pattern (with a
    characteristic bit-reversed input or output ordering, depending on the variant). This is conceptually very
    similar territory to this module's CORDIC cascades: a repeated small structure, chained together, converging on
    a result no single stage could produce alone.</p>

    ${viz("fftButterfly", {}, {
      title: "THE RADIX-2 BUTTERFLY NETWORK (N=8)",
      caption: "Three stages of simple 2-in/2-out combines replace 64 complex multiply-accumulates. This structure is the entire O(N log N) saving — and the bonus folder for this module has a working 4-point version in VHDL you can simulate."
    })}

    <div class="callout">
      <span class="callout-label">WHY THIS IS THEORY-ONLY IN THIS COURSE</span>
      A genuinely correct, working FFT core — complex-valued arithmetic, a twiddle factor ROM, bit-reversal
      addressing, pipelined or memory-based butterfly scheduling — is real production-scale work, well beyond what
      could be hand-verified with the same confidence as this course's other coursework. It's covered here at the
      concept level deliberately, rather than shipping something I couldn't fully stand behind. If you want to go
      further, this is the natural place to reach for Vivado's own FFT IP core and study its interface and behavior
      against what you've just learned.
    </div>

    <h2>10.7 — Where CORDIC and FFT actually get used</h2>
    <p>CORDIC shows up anywhere you need sin/cos/magnitude/phase without spending a multiplier on it — direct
    digital synthesis (generating a sine wave), demodulators, polar-to-rectangular conversion. FFTs show up anywhere
    you need to actually see a signal's frequency content — spectrum analyzers, OFDM communications, and as a
    building block inside more complex algorithms. Both are exactly the kind of thing you'd reach for
    <strong>Vivado's IP catalog</strong> for in a real project (dedicated, verified, timing-optimized FFT and CORDIC
    IP cores exist for precisely this reason) — but understanding what's inside them, which this module and Module
    5's theory together now give you, is what lets you use them well rather than as a total black box.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — CORDIC BEYOND CIRCULAR ROTATION</span>
      This module only covers CORDIC's <strong>circular</strong> mode (ordinary sin/cos rotation). The same
      shift-and-add iteration, with a small change to the recurrence and the angle table, also computes
      <strong>hyperbolic</strong> functions (sinh, cosh, and — via a follow-up division-free trick — natural log and
      square root) and even plain <strong>linear</strong> multiply/divide. This is why CORDIC shows up in
      surprisingly unrelated-looking corners of a DSP toolchain: the same core hardware structure, with one
      parameter changed, computes trigonometry, hyperbolic functions, or basic arithmetic. Worth knowing the family
      exists if you ever see "CORDIC" mentioned somewhere that isn't obviously about angles.
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — A single CORDIC stage</h2>
    <p>The <code>i=0</code> rotation — 45 degrees, and the only stage simple enough to verify with pure integer
    arithmetic and zero rounding.</p>
    <div class="file-ref">On disk at: <b>modules/10-cordic-fft/examples/ex1_cordic_stage.vhd</b></div>
    ${codeBlock("ex1_cordic_stage.vhd (core)", `x_shifted <= shift_right(x_s, SHIFT);
y_shifted <= shift_right(y_s, SHIFT);

process (clk)
begin
    if rising_edge(clk) then
        if d = '1' then
            x_next <= resize(x_s, WIDTH+1) - resize(y_shifted, WIDTH+1);
            y_next <= resize(y_s, WIDTH+1) + resize(x_shifted, WIDTH+1);
        else
            x_next <= resize(x_s, WIDTH+1) + resize(y_shifted, WIDTH+1);
            y_next <= resize(y_s, WIDTH+1) - resize(x_shifted, WIDTH+1);
        end if;
    end if;
end process;`)}

    ${runCommandsWidget("ex1_cordic_stage", "Simulate this example")}

    <h2>Example 2 — Two stages cascaded</h2>
    <p>Structural instantiation of the same reusable <code>cordic_stage</code> entity, twice — exactly Module 1's
    half_adder/full_adder composition pattern, applied here.</p>
    <div class="file-ref">On disk at: <b>modules/10-cordic-fft/examples/ex2_cordic_2stage.vhd</b></div>
    ${codeBlock("ex2_cordic_2stage.vhd (core)", `stage0: cordic_stage
    generic map (WIDTH => 8, SHIFT => 0)
    port map (clk => clk, d => d, x_in => x_in, y_in => y_in, x_out => x1, y_out => y1);

stage1: cordic_stage
    generic map (WIDTH => 9, SHIFT => 1)
    port map (clk => clk, d => d, x_in => x1, y_in => y1, x_out => x_out, y_out => y_out);`)}

    ${runCommandsWidget("ex2_cordic_2stage", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">NOTICE THE LATENCY</span>
      This is a 2-stage pipeline — same structure, same reasoning, as Module 6's MAC cascade. The result genuinely
      needs 2 clock edges to fully propagate before it's meaningful, exactly like before.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Feed Example 2 the opposite <code>d</code> sequence (flip every '1' to '0' and vice versa) and predict, by
      hand, which quadrant the output vector should land in before you simulate. Since each stage's direction
      literally just flips the sign of the shift-and-add in section 10.2's equations, this is a good way to build
      real intuition for what "d[i] = +1 or -1" is actually steering, rather than just accepting the equation.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — 3-Stage CORDIC Cascade</h2>
    <p><strong>Target time: ~30 minutes.</strong> One more stage than Example 2, same pattern — instantiate
    <code>cordic_stage</code> a third time, wired to the previous stage's output, width growing again to match.</p>

    <h2>Spec</h2>
    <p>Inside the given entity, instantiate three <code>cordic_stage</code> components in sequence:</p>
    <ol>
      <li><code>stage0</code>: <code>WIDTH=>8, SHIFT=>0</code>, from <code>x_in</code>/<code>y_in</code> to <code>x1</code>/<code>y1</code></li>
      <li><code>stage1</code>: <code>WIDTH=>9, SHIFT=>1</code>, from <code>x1</code>/<code>y1</code> to <code>x2</code>/<code>y2</code></li>
      <li><code>stage2</code>: <code>WIDTH=>10, SHIFT=>2</code>, from <code>x2</code>/<code>y2</code> to <code>x_out</code>/<code>y_out</code></li>
    </ol>
    <p>Exactly Example 2's pattern, extended by one more identical instantiation.</p>

    <div class="file-ref">
      Skeleton to edit: <b>modules/10-cordic-fft/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/10-cordic-fft/coursework/coursework_tb.vhd</b><br>
      Also needed: <b>modules/10-cordic-fft/examples/ex1_cordic_stage.vhd</b> (the reusable component — compile this too)
    </div>

    ${runCommandsWidget("coursework_m10", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="stage0"></span><span>stage0 correctly wired (WIDTH=8, SHIFT=0)</span></div>
      <div class="check-item"><span class="check-box" data-item="stage1"></span><span>stage1 correctly wired (WIDTH=9, SHIFT=1), fed from stage0's output</span></div>
      <div class="check-item"><span class="check-box" data-item="stage2"></span><span>stage2 correctly wired (WIDTH=10, SHIFT=2), fed from stage1's output</span></div>
      <div class="check-item"><span class="check-box" data-item="testbench"></span><span>coursework_tb.vhd reports (13,162) after 3 clock edges</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/10-cordic-fft/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Add a 4th stage (<code>WIDTH=>11, SHIFT=>3</code>), continuing the same pattern one step further, and update
      the checklist's expected final coordinate accordingly (re-derive it by hand from section 10.2's iteration
      equations, or by simulating stage-by-stage). A good check on whether you actually understand the recurrence,
      rather than just pattern-matching the existing three instantiations.
    </div>
  `,

  quiz: [
    { q: "What makes each CORDIC iteration avoid needing a multiplier?", options: [
        "It approximates the rotation instead of computing it properly",
        "Rotating by arctan(2^-i) means the scaling factor 2^-i is exactly a right-shift by i bits, not a general multiply",
        "CORDIC uses a lookup table instead of any arithmetic",
        "It only works for 45-degree rotations, which need no scaling at all"
      ], correct: 1 },
    { q: "What is the CORDIC 'gain factor', and why does it exist?", options: [
        "A configuration error that should always be corrected to exactly 1",
        "Each shift-and-add stage doesn't perfectly preserve magnitude — it scales the vector up slightly (~1.647 total across many stages), which real implementations compensate for by pre- or post-scaling",
        "It only applies in vectoring mode, never rotation mode",
        "It's a property of the input vector's own magnitude, not the algorithm"
      ], correct: 1 },
    { q: "The FFT computes a genuinely different, approximate answer compared to the direct DFT. True or false?", options: [
        "True — FFT trades some accuracy for speed",
        "False — the FFT computes the EXACT same DFT result, just in O(N log N) instead of O(N^2), by exploiting redundancy in the twiddle factors",
        "True, but only for non-power-of-2 sizes",
        "False, but only because modern FPGAs have enough precision to hide the difference"
      ], correct: 1 },
    { q: "What is an FFT 'butterfly'?", options: [
        "A visualization tool for viewing frequency spectra",
        "The simple 2-input, 2-output combine operation (A+W*B, A-W*B) that the radix-2 FFT is built from, repeated across log2(N) layers",
        "A type of window function applied before transforming",
        "An error-correction mechanism specific to fixed-point FFTs"
      ], correct: 1 },
    { q: "Why does this course cover FFT only at the concept level, without a working coursework implementation?", options: [
        "FFTs are not actually used in real FPGA designs",
        "A genuinely correct FFT core (complex arithmetic, twiddle ROM, bit-reversal addressing) is real production-scale work, beyond what could be hand-verified with the same confidence as this course's other exercises",
        "FFTs cannot be implemented in VHDL at all",
        "Vivado does not provide any FFT-related tools"
      ], correct: 1 },
    { q: "(Stretch) Beyond ordinary sin/cos rotation, what else can a CORDIC-style shift-and-add iteration compute (with a modified recurrence and angle table)?", options: [
        "Nothing — CORDIC only ever computes circular rotations",
        "Hyperbolic functions (sinh/cosh, and via a follow-up trick, log and square root) and plain linear multiply/divide",
        "Only FFT butterflies, nothing else",
        "Floating-point conversion exclusively"
      ], correct: 1 },
  ],
};

MODULE_CONTENT.m10 = M10;

// ---------- MODULE 11 CONTENT ----------
const M11 = {
  id: "m11",
  index: "M11",
  title: "Clock Domain Crossing",
  tagline: "Every module so far assumed one clock. Real designs rarely have just one — this is how you safely move a signal between clocks that don't share a common edge.",

  theoryHTML: `
    <h2>11.1 — Why this suddenly matters</h2>
    <p>Every entity built in this course so far — every register, every FSM, every filter — assumed a single clock
    domain throughout. Real designs usually don't get that luxury: an ADC running at its own clock, a processing
    pipeline at another, an AXI or PCIe interface at a third. Any signal crossing between clocks that don't share a
    known, fixed phase relationship needs explicit handling, or you risk <strong>metastability</strong>.</p>

    <h2>11.2 — What metastability actually is</h2>
    <p>A flip-flop has a <strong>setup time</strong> and <strong>hold time</strong> — a narrow window around the
    clock edge during which its input must stay stable, or its behaviour isn't guaranteed. If a signal changes
    inside that window (which is exactly what happens when a signal crosses from an unrelated clock domain, since
    there's no guarantee it won't), the flip-flop's output can briefly settle into an unstable voltage between '0'
    and '1' — <strong>metastability</strong> — before eventually resolving to a valid logic level, usually quickly,
    but not on any guaranteed schedule.</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: A PHYSICAL PICTURE OF METASTABILITY</span>
      A useful (if imperfect) mental image: balancing a ball exactly on top of a knife-edge ridge. Nudge it slightly
      to either side and it rolls decisively down to one stable resting point or the other — but land it precisely
      on the peak, and it can teeter there for an unpredictable amount of time before finally committing to a side.
      A flip-flop sampling a signal that changes right during its setup/hold window is in an analogous situation
      electrically: it's being asked to "decide" 0 or 1 at the exact moment there isn't yet a clear answer. It
      virtually always resolves to a valid level well before the next stage needs it — the entire point of the
      double-flop synchronizer (11.3) is giving it that extra clock period of "settling time" before anything
      downstream depends on the result.
    </div>

    <div class="callout warn">
      <span class="callout-label">AN HONEST LIMITATION OF EVERYTHING IN THIS MODULE</span>
      Metastability is a genuinely <strong>analog</strong> phenomenon — a real voltage settling behaviour on real
      silicon. Digital RTL simulation models every register as an ideal, instantaneous device with no such state.
      This means <strong>no testbench in this module can demonstrate metastability protection</strong> — only the
      logical/structural correctness of the circuits that provide it. The actual protection synchronizers give you
      is a hardware-level statistical guarantee (an extremely low, well-characterized failure probability per
      transfer), verified through silicon characteristics and timing analysis, not through simulation. Worth
      knowing this clearly rather than assuming a passing testbench means more than it does.
    </div>

    <h2>11.3 — The double-flop synchronizer</h2>
    <p>The standard technique for a single-bit <strong>level</strong> signal: two flip-flops in series, both
    clocked by the destination domain, with <strong>no combinational logic between them</strong>. The first flop may
    go metastable; by the time the second flop samples it — one full clock period later — it has almost certainly
    resolved to a clean '0' or '1'. That "no logic between them" rule is crucial: any combinational logic sampling a
    still-metastable value could produce different, inconsistent results on different downstream paths, defeating
    the entire point.</p>

    ${viz("cdcSync", {}, {
      title: "ANIMATED — A SIGNAL CROSSING CLOCK DOMAINS",
      caption: "async_in changes whenever its own domain feels like it — including right at clk_dst's edge. Stage 1 absorbs that risk; stage 2 samples a full clock period later, by which point it has resolved. Note the honest caveat: simulation can show you the structure, never the metastability itself."
    })}

    <h2>11.4 — Why a plain double-flop isn't enough for a pulse</h2>
    <p>A single-cycle <strong>pulse</strong> is a genuinely different problem: if that one source-domain cycle
    simply doesn't line up with when the destination clock happens to sample it, the pulse can be missed entirely —
    silently, with no error, no warning. The standard fix: don't send the pulse itself — <strong>toggle</strong> a
    bit every time the source event occurs (a level, which can't be "missed" the way a narrow pulse can), double-flop
    <em>that</em> toggle bit across domains, then detect a <strong>change</strong> in the synchronized copy to
    regenerate a clean pulse on the destination side. This module's Example 2 is exactly this pattern.</p>

    <h2>11.5 — Multi-bit data: why double-flopping each bit independently fails</h2>
    <p>If you naively double-flop every bit of a multi-bit bus independently, different bits can resolve on
    different cycles relative to when the source actually updated the whole bus — producing a genuinely garbled
    mix of old and new bits that never existed as a real value on either side. This is the <strong>bus coherency
    problem</strong>, and it's why multi-bit CDC needs a different technique: either a <strong>handshake</strong>
    (this module's coursework) that only samples data once both sides have agreed it's stable, or (for continuously
    updating values like FIFO pointers) <strong>Gray coding</strong> — a numbering scheme where only one bit ever
    changes between consecutive values, so even if bits resolve on slightly different cycles, the result is
    guaranteed to be either the old or the new value, never a spurious third one. Gray coding is the standard
    technique behind async FIFOs specifically — worth knowing the name and the idea, even though building a full
    async FIFO is beyond this module's coursework.</p>

    <h2>11.6 — A handshake, built from pieces you already trust</h2>
    <p>This module's coursework builds a minimal round-trip request/acknowledge handshake by reusing the
    already-verified double-flop synchronizer <strong>twice</strong> — once per direction — exactly Module 1's
    half_adder/full_adder structural composition style, applied to a genuinely new problem.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — MTBF, ASYNC_REG, AND WHEN 2 FLOPS ISN'T ENOUGH</span>
      <p style="margin-bottom:10px;">The "virtually certain to have resolved" language in 11.3 has a precise,
      quantifiable form: a synchronizer's reliability is characterized by its <strong>Mean Time Between Failures
      (MTBF)</strong> — the average time before a metastable event fails to resolve within the available settling
      window. MTBF depends on clock frequency, the crossing signal's toggle rate, and the specific flip-flop's
      silicon characteristics; real designs sometimes use a 3-flop (or deeper) synchronizer chain specifically to
      push MTBF from "very good" to "effectively never fails across the product's lifetime," at the cost of one
      extra cycle of latency per stage added.</p>
      <p style="margin-bottom:0;"><strong>A Vivado-specific practical note:</strong> synchronizer registers need an
      <code>ASYNC_REG</code> attribute set in the constraints, telling the synthesis and place-and-route tools to
      keep the synchronizer flops physically close together and exempt from ordinary timing analysis between them
      (since by design, that path is expected to sometimes violate setup/hold — that's the entire premise of CDC).
      Without it, the tools might "optimize" your carefully-built synchronizer in ways that break the very property
      it exists to provide.</p>
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — Double-flop synchronizer</h2>
    <p>The fundamental building block: two registers in series, destination-clocked, nothing between them.</p>
    <div class="file-ref">On disk at: <b>modules/11-clock-domain-crossing/examples/ex1_sync_2ff.vhd</b></div>
    ${codeBlock("ex1_sync_2ff.vhd (core)", `process (clk_dst)
begin
    if rising_edge(clk_dst) then
        stage1 <= async_in;  -- may briefly go metastable in real hardware
        stage2 <= stage1;    -- by now, virtually certain to have resolved
    end if;
end process;

sync_out <= stage2;`)}

    ${runCommandsWidget("ex1_sync_2ff", "Simulate this example")}

    <h2>Example 2 — Pulse synchronizer (toggle + edge detect)</h2>
    <p>Solves the "pulse might be missed" problem from section 11.4, built directly on top of Example 1's
    structure.</p>
    <div class="file-ref">On disk at: <b>modules/11-clock-domain-crossing/examples/ex2_pulse_sync.vhd</b></div>
    ${codeBlock("ex2_pulse_sync.vhd (core)", `-- source domain: toggle on every pulse
if pulse_in = '1' then
    toggle_reg <= not toggle_reg;
end if;

-- destination domain: double-flop the toggle bit, then detect a change
sync1 <= toggle_reg;
sync2 <= sync1;
sync2_delayed <= sync2;

pulse_out <= sync2 xor sync2_delayed;`)}

    ${runCommandsWidget("ex2_pulse_sync", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">A DIFFERENT KIND OF TESTBENCH</span>
      This example's testbench uses two genuinely independent clocks with unrelated periods, and checks something
      deliberately robust — "exactly one destination pulse occurred, somewhere in a generous window" — rather than
      an exact cycle number. That's a more honest way to verify cross-domain behaviour than pinning down fragile
      exact timing that isn't really the point.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Drive Example 2 with two source pulses spaced only 1 source-domain cycle apart (rather than the testbench's
      well-separated ones) and observe what happens at the output. Because the toggle bit only has two states, two
      pulses that occur faster than the synchronizer can propagate a change can merge into what looks like a single
      destination event — a real limitation of the toggle technique worth seeing directly, not just being told
      about.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Round-Trip Request/Acknowledge Handshake</h2>
    <p><strong>Target time: ~30 minutes.</strong> Two instances of Example 1's already-proven <code>sync_2ff</code>,
    wired in opposite directions, form a minimal complete handshake.</p>

    <h2>Spec</h2>
    <ol>
      <li>Instantiate <code>sync_2ff</code> once to synchronize <code>req_in</code> (a level, held by the source
      side — deliberately avoiding pulse-timing complexity) into the destination domain, producing
      <code>req_seen_dst_i</code>.</li>
      <li>Instantiate a <strong>second</strong> <code>sync_2ff</code> to synchronize
      <code>req_seen_dst_i</code> back into the source domain, producing <code>ack_out</code>. This is the
      acknowledge path — the destination automatically "echoes" its awareness of the request back to the source.</li>
    </ol>
    <p>The component's port named <code>clk_dst</code> just means "whichever domain you're synchronizing INTO" —
    for the second instance, that's genuinely the source domain, even though the generic port name doesn't change.</p>

    <div class="file-ref">
      Skeleton to edit: <b>modules/11-clock-domain-crossing/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/11-clock-domain-crossing/coursework/coursework_tb.vhd</b><br>
      Also needed: <b>modules/11-clock-domain-crossing/examples/ex1_sync_2ff.vhd</b> (compile this too)
    </div>

    ${runCommandsWidget("coursework_m11", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="reqsync"></span><span>request correctly synchronized into the destination domain</span></div>
      <div class="check-item"><span class="check-box" data-item="acksync"></span><span>acknowledge correctly synchronized back into the source domain</span></div>
      <div class="check-item"><span class="check-box" data-item="deassert"></span><span>both correctly return low once the request is deasserted</span></div>
      <div class="check-item"><span class="check-box" data-item="testbench"></span><span>coursework_tb.vhd runs clean — all checks report PASS</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/11-clock-domain-crossing/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Add a <code>busy</code> output (source domain) that goes high the moment <code>req_in</code> is asserted and
      only returns low once <code>ack_out</code> confirms the destination has seen it AND <code>req_in</code> has
      been deasserted again — a proper return-to-zero handshake that prevents the source from starting a second
      request before the first one has genuinely completed round-trip. This is the kind of guard real handshake-based
      CDC logic needs once more than one request might ever be in flight.
    </div>
  `,

  quiz: [
    { q: "What can RTL simulation actually verify about a clock domain crossing synchronizer?", options: [
        "It can fully verify metastability protection, exactly like real hardware testing",
        "Only the circuit's logical/structural correctness — metastability itself is an analog phenomenon that digital simulation cannot model at all",
        "Nothing useful — simulating CDC circuits is pointless",
        "It can verify metastability only if the clock periods are chosen to be very different"
      ], correct: 1 },
    { q: "Why does a double-flop synchronizer need NO combinational logic between the two flip-flops?", options: [
        "It's just a style preference with no functional effect",
        "Combinational logic sampling a still-possibly-metastable value from the first flop could produce different, inconsistent results on different paths, defeating the synchronizer's purpose",
        "VHDL doesn't allow logic between two registers in the same process",
        "It would only matter if the two flip-flops used different clocks"
      ], correct: 1 },
    { q: "Why can't a single-cycle pulse just be double-flopped directly, the way a level signal can?", options: [
        "Pulses work fine with a plain double-flop — no special handling needed",
        "If the source pulse's one cycle doesn't line up with when the destination clock samples it, the pulse can be silently missed entirely",
        "Double-flopping is only defined for buses, never single bits",
        "Pulses need three flip-flops instead of two, not a different technique"
      ], correct: 1 },
    { q: "What goes wrong if you double-flop each bit of a multi-bit bus independently?", options: [
        "Nothing — this is the standard, correct technique for multi-bit CDC",
        "Different bits can resolve on different cycles relative to the source's update, producing a garbled combination of old and new bits that never existed as a real value",
        "It works, but uses twice as many flip-flops as necessary",
        "It only fails if the bus is wider than 8 bits"
      ], correct: 1 },
    { q: "What property does Gray coding give a value's binary representation that makes it useful for CDC?", options: [
        "It makes the value's magnitude easier to compare",
        "Only one bit changes between any two consecutive values, so even if bits resolve on slightly different cycles, a synchronizer reads either the old or new value — never a spurious third one",
        "It automatically corrects any bit errors that occur",
        "It reduces the number of bits needed to represent large values"
      ], correct: 1 },
    { q: "(Stretch) What does the ASYNC_REG attribute tell Vivado's synthesis and implementation tools about a synchronizer's flip-flops?", options: [
        "To keep them physically close together and exempt the path between them from ordinary setup/hold timing analysis, since that path is expected to occasionally violate timing by design",
        "To run them at a higher clock frequency than the rest of the design",
        "To duplicate them automatically for redundancy",
        "It has no effect and exists only for documentation purposes"
      ], correct: 0 },
  ],
};

MODULE_CONTENT.m11 = M11;

// ---------- MODULE 12 CONTENT ----------
const M12 = {
  id: "m12",
  index: "M12",
  title: "AXI4-Stream Interfacing",
  tagline: "The standard convention behind almost every Xilinx IP core and custom RTL block talking to each other — largely the valid signal you already know, plus one genuinely new piece.",

  theoryHTML: `
    <h2>12.1 — What AXI4-Stream is</h2>
    <p><strong>AXI4-Stream</strong> is the simplest member of the AXI4 interface family — no addresses, just a
    continuous flow of data from one point to another. It's the standard way custom RTL blocks talk to each other
    and to Xilinx's own IP inside a Vivado design (DMA engines, the FFT and CORDIC IP mentioned in Module 10, and
    anything you connect together in IP Integrator).</p>

    <h2>12.2 — The signals, and what's actually new</h2>
    <p>Three signals matter for this module: <strong>TDATA</strong> (the payload), <strong>TVALID</strong>
    (source asserts: "TDATA is valid this cycle" — this is exactly Module 6 and Module 9's <code>valid_out</code>,
    now with a standardized name), and <strong>TREADY</strong> (destination asserts: "I can accept data this
    cycle"). TVALID you already understand. TREADY is the genuinely new piece: <strong>backpressure</strong> — a
    way for the consumer to say "not yet," something Module 6 and Module 9's designs never needed because nothing
    downstream of them could ever refuse data.</p>

    <h2>12.3 — The core rule</h2>
    <p>A transfer happens on any clock cycle where <strong>both TVALID and TREADY are high, simultaneously</strong>.
    That's the entire protocol, stated precisely. Everything else is consequences of that one rule.</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: BACKPRESSURE, AS A PHYSICAL ANALOGY</span>
      Picture a conveyor belt handing boxes to a worker who packs them into a truck. The belt raising TVALID is it
      saying "here's a box, ready for you." The worker's own equivalent of TREADY is only saying "yes, hand it over"
      once they've actually got a free hand — if the truck is momentarily full, they simply don't reach out, and the
      belt has to hold that box in place rather than shove it off the end regardless. Nothing is lost, nothing is
      duplicated — the handoff just waits for both sides to be ready at the same instant. That is the entire AXI4-
      Stream protocol, translated out of signal names.
    </div>

    ${viz("axiHandshake", {}, {
      title: "INTERACTIVE — CLICK CYCLES, SEE WHICH ONES TRANSFER",
      caption: "Toggle TVALID and TREADY on any cycle. A transfer only occurs where both are high at once — try making one high while the other is low and confirm nothing moves. Notice TDATA holds steady through the stalls: backpressure delays data, it never drops or duplicates it."
    })}

    <h2>12.4 — Backpressure: what must happen when TREADY is low</h2>
    <p>If TREADY is low, the source must <strong>hold TDATA and TVALID stable</strong> — never drop the data,
    never advance to the next value, never lower TVALID — until TREADY eventually goes high and the transfer
    completes. This module's Example 1 (a counter source) implements exactly this: it only advances to the next
    count value the cycle after a transfer was actually accepted (<code>valid AND ready</code>), otherwise it holds.</p>

    <div class="callout warn">
      <span class="callout-label">A REAL PROTOCOL RULE WORTH KNOWING</span>
      TVALID must never depend combinationally on TREADY — a source shouldn't wait to see whether the destination
      is ready before deciding whether it even has valid data; those are logically independent facts. TREADY MAY
      depend combinationally on TVALID (a destination can reasonably decide its own readiness partly based on
      whether there's anything to receive) — the asymmetry is deliberate, and violating it is a genuine, well-known
      source of protocol bugs in real designs.
    </div>

    <h2>12.5 — Naming convention: "s_" and "m_"</h2>
    <p>Standard AXI-Stream naming prefixes ports by which side of the interface they belong to:
    <strong>"m_"</strong> for a <strong>master</strong> interface (this entity is driving data outward,
    downstream — Example 1's source), and <strong>"s_"</strong> for a <strong>slave</strong> interface (this
    entity is receiving data from upstream — Example 2's sink). This convention is universal across Xilinx IP —
    recognizing it on sight is genuinely useful the first time you open an unfamiliar IP core's datasheet.</p>

    <h2>12.6 — Wiring two interfaces together</h2>
    <p>Connecting a master to a slave always follows the same pattern: TVALID and TDATA flow from master to slave
    (the data direction), and TREADY flows the <em>opposite</em> way, from slave back to master — the only signal
    in the connection that flows "upstream." This module's coursework is exactly this wiring exercise, connecting
    Example 1 directly into Example 2.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — THE REST OF THE AXI4-STREAM SIGNAL SET</span>
      This module deliberately covers only TDATA/TVALID/TREADY — enough for a genuinely continuous, unframed stream.
      Real designs commonly add: <strong>TLAST</strong> (marks the final beat of a packet — turns an endless stream
      into discrete, framed transfers, e.g. one video line or one Ethernet frame at a time), <strong>TKEEP/TSTRB</strong>
      (byte-lane qualifiers — which bytes within a wide TDATA word are actually valid/meaningful on a given beat,
      needed once your data width no longer divides evenly into your packet sizes), and <strong>TID/TDEST</strong>
      (routing information, used when a single physical stream carries interleaved data from/to multiple logical
      sources or destinations, as inside an AXI-Stream interconnect or switch). Vivado's IP Integrator will show you
      exactly which of these a given IP core's stream interface actually implements — worth checking before
      assuming a core only needs the three signals this module covers.
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — AXI-Stream source (master)</h2>
    <p>A free-running counter offered as a stream — advances only when a transfer is actually accepted.</p>
    <div class="file-ref">On disk at: <b>modules/12-axi4-stream/examples/ex1_axis_counter_source.vhd</b></div>
    ${codeBlock("ex1_axis_counter_source.vhd (core)", `valid_reg <= '1';  -- always has a next value ready to offer

if valid_reg = '1' and m_tready = '1' then
    count <= count + 1;  -- ONLY advance once actually accepted
end if;
-- if m_tready='0': count and valid_reg both hold — correct backpressure`)}

    ${runCommandsWidget("ex1_axis_source", "Simulate this example")}

    <h2>Example 2 — AXI-Stream sink (slave)</h2>
    <p>Accumulates every value it accepts, deliberately not ready 1 cycle out of every 4 — reusing Module 2's
    counter wraparound as a genuine feature (periodic backpressure) rather than a bug.</p>
    <div class="file-ref">On disk at: <b>modules/12-axi4-stream/examples/ex2_axis_sink_accumulate.vhd</b></div>
    ${codeBlock("ex2_axis_sink_accumulate.vhd (core)", `ready_reg <= '0' when pause_count = 3 else '1';
s_tready  <= ready_reg;

if s_tvalid = '1' and ready_reg = '1' then
    acc <= acc + resize(unsigned(s_tdata), ACC_WIDTH);
end if;`)}

    <div class="callout">
      <span class="callout-label">NOT TESTED IN ISOLATION</span>
      Example 2 doesn't have its own standalone testbench — the meaningful test is Example 1 and Example 2 actually
      connected, which is exactly this module's coursework.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Change Example 2's pause pattern from a fixed "1 cycle in 4" to something irregular — e.g. not-ready whenever
      an internal free-running counter's bit 1 XOR bit 3 is set — and re-run the coursework's connected testbench
      unmodified. The handshake rule doesn't care how irregular the sink's readiness pattern is; every value the
      source produces should still be accepted exactly once, regardless of the exact stall pattern used to prove it.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Connect the Source to the Sink</h2>
    <p><strong>Target time: ~30 minutes.</strong> Wire Example 1 directly into Example 2 — a genuine point-to-point
    AXI-Stream connection.</p>

    <h2>Spec</h2>
    <p>Declare three internal signals (tvalid, tready, tdata), then:</p>
    <ol>
      <li>Instantiate <code>axis_counter_source</code>, with its <code>m_tvalid</code>/<code>m_tdata</code> driving
      your internal signals, and its <code>m_tready</code> driven BY your internal tready signal.</li>
      <li>Instantiate <code>axis_sink_accumulate</code>, with its <code>s_tvalid</code>/<code>s_tdata</code>
      driven FROM the same internal signals, and its <code>s_tready</code> output driving your internal tready
      signal (this is the "flows backward" connection from section 12.6).</li>
    </ol>

    <div class="callout">
      <span class="callout-label">WHAT SHOULD HAPPEN</span>
      Despite the sink stalling 1 cycle in 4, every value the source produces should still be accepted exactly
      once — none skipped, none doubled. That's the entire point of the handshake rule: backpressure causes delay,
      never data loss or duplication.
    </div>

    <div class="file-ref">
      Skeleton to edit: <b>modules/12-axi4-stream/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/12-axi4-stream/coursework/coursework_tb.vhd</b><br>
      Also needed: both example files (compile all four together)
    </div>

    ${runCommandsWidget("coursework_m12", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="source"></span><span>source instantiated and wired correctly</span></div>
      <div class="check-item"><span class="check-box" data-item="sink"></span><span>sink instantiated and wired correctly</span></div>
      <div class="check-item"><span class="check-box" data-item="tready"></span><span>tready correctly flows backward (sink to source)</span></div>
      <div class="check-item"><span class="check-box" data-item="testbench"></span><span>coursework_tb.vhd reports acc_out=15 after the check window</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/12-axi4-stream/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Add a <code>TLAST</code> signal to both source and sink: have the source assert it on every 4th accepted
      transfer (marking a 4-beat "packet"), and have the sink use it to reset its accumulator back to zero the cycle
      after a TLAST-marked transfer is accepted — turning the running total into a per-packet sum instead of one
      ever-growing accumulation. This is the theory tab's TLAST concept, made into an actual working piece of RTL.
    </div>
  `,

  quiz: [
    { q: "What is the core AXI4-Stream transfer rule?", options: [
        "A transfer happens whenever TVALID is high, regardless of TREADY",
        "A transfer happens on any clock cycle where BOTH TVALID and TREADY are high simultaneously",
        "A transfer happens whenever TDATA changes value",
        "A transfer happens once per clock cycle unconditionally"
      ], correct: 1 },
    { q: "What must a source do when TREADY is low?", options: [
        "Drop the current data and wait for new data to arrive",
        "Hold TDATA and TVALID stable — never advance or lower TVALID — until TREADY goes high and the transfer completes",
        "Immediately lower TVALID until it's ready to try again",
        "Nothing specific — TREADY has no effect on the source's behavior"
      ], correct: 1 },
    { q: "Why must TVALID never depend combinationally on TREADY?", options: [
        "It's purely a style convention with no real consequence",
        "Whether a source HAS valid data and whether the destination happens to be ready are logically independent facts — conflating them is a well-known source of real protocol bugs",
        "VHDL syntax doesn't allow TVALID to be combinational at all",
        "TREADY is always allowed to depend on TVALID, so the reverse must also always be true"
      ], correct: 1 },
    { q: "In AXI-Stream naming convention, what does the 's_' prefix mean?", options: [
        "'Slave' — an interface receiving data from upstream",
        "'Source' — an interface sending data downstream",
        "'Synchronous' — as opposed to an asynchronous interface",
        "'Signed' — indicating the data is signed rather than unsigned"
      ], correct: 0 },
    { q: "When wiring a master interface to a slave interface, which signal flows in the OPPOSITE direction from the data itself?", options: [
        "TDATA",
        "TVALID",
        "TREADY",
        "TLAST"
      ], correct: 2 },
    { q: "(Stretch) What does the TLAST signal add to a plain AXI4-Stream connection?", options: [
        "It marks the final beat of a packet, turning an otherwise endless stream into discrete, framed transfers",
        "It replaces the need for TREADY entirely",
        "It indicates which byte lanes of TDATA are valid on a given beat",
        "It specifies the clock frequency of the interface"
      ], correct: 0 },
  ],
};

MODULE_CONTENT.m12 = M12;

// ---------- MODULE 13 CONTENT ----------
const M13 = {
  id: "m13",
  index: "M13",
  title: "Stimulus Generation & Signal Sources",
  tagline: "The last Systems & Integration module — building the realistic test signals your Module 7-9 filters actually deserve to be tested against.",

  theoryHTML: `
    <h2>13.1 — Why synthetic signal sources matter</h2>
    <p>Every filter testbench so far (Modules 7-9) used impulses, steps, or small hand-picked sequences — perfect
    for verifying exact correctness, but not very representative of what a filter actually has to handle in the
    real world. Feeding a filter a realistic signal — a sine wave, ideally with some noise mixed in — lets you
    directly observe (on a waveform) whether it's doing its actual job: passing what it should, rejecting what it
    shouldn't. Generating such signals in hardware is its own small, genuinely useful skill area.</p>

    <h2>13.2 — Direct Digital Synthesis (DDS)</h2>
    <p>The standard technique for generating a sine wave in hardware: a free-running <strong>phase accumulator</strong>
    (just another counter — Module 2 and Module 8's familiar pattern) increments every cycle and wraps around; its
    upper bits index into a precomputed <strong>sine lookup table</strong> (a ROM). Frequency is controlled purely
    by how much the accumulator increments each cycle — a bigger increment wraps around faster, producing a higher
    frequency, with zero change to the hardware itself. This is precisely how most real digital sine-wave generators
    work, from simple test benches to actual RF synthesis hardware.</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: THE DDS FREQUENCY FORMULA</span>
      Put a number on section 13.2's description: for an <code>N</code>-bit phase accumulator running at clock
      frequency <code>Fclk</code> with increment <code>M</code> added every cycle, the output frequency is
      <code>Fout = (M · Fclk) / 2^N</code>. Intuitively: the accumulator takes <code>2^N / M</code> clock cycles to
      wrap all the way around once (one full sine cycle), and dividing the clock rate by "cycles per wrap" gives the
      output frequency directly. A wider accumulator (<code>N</code>) gives finer frequency resolution (smaller
      steps between selectable output frequencies) without needing a faster clock — the main reason real DDS
      designs often use accumulators considerably wider than the sine table's own address width.
    </div>

    <div class="callout">
      <span class="callout-label">THE MODULE 10 CONNECTION</span>
      CORDIC (Module 10) is genuinely an <em>alternative</em> way to produce sin/cos values — computed iteratively
      via shift-add rather than looked up from a table. DDS+LUT trades table memory for simplicity and speed;
      CORDIC trades a few cycles of latency for needing no memory at all. Which one a real design uses is a genuine
      resource trade-off, not a right-or-wrong choice.
    </div>

    ${viz("dds", {}, {
      title: "ANIMATED — THE PHASE WHEEL DRIVING A SINE",
      caption: "The accumulator ticks around the wheel by a fixed increment each cycle; its upper bits index the sine lookup table, producing the trace on the right. Raise the increment and the wheel spins faster — higher output frequency, with the hardware completely unchanged."
    })}

    <h2>13.3 — LFSRs: pseudo-random noise with no multiplier</h2>
    <p>A <strong>Linear Feedback Shift Register</strong> is exactly what it sounds like: a shift register (Module 2
    again) whose serial input is XOR feedback taken from specific bit positions ("taps"), rather than an external
    signal. With the right tap positions, an N-bit LFSR is <strong>maximal-length</strong> — it cycles through all
    <code>2ᴺ - 1</code> nonzero states exactly once before repeating, giving a simple, deterministic,
    good-enough-for-testing pseudo-random bit source, using nothing but a shift register and a couple of XOR gates.</p>

    ${viz("lfsr", {}, {
      title: "ANIMATED — AN LFSR WALKING ALL 15 NONZERO STATES",
      caption: "Press PLAY and watch the state grid fill in. It visits every one of the 15 nonzero states exactly once before repeating — and never touches 0000, which is greyed out because it's genuinely unreachable (and would be a permanent trap if you ever seeded it there)."
    })}

    <div class="callout warn">
      <span class="callout-label">THE CLASSIC LFSR GOTCHA</span>
      A plain XOR-feedback LFSR can <strong>never escape the all-zero state</strong> — the XOR of all zeros is
      always zero, so once there, it's stuck there forever. This is precisely why the seed (and the reset value)
      must always be nonzero — a mistake here is a genuine, well-known, easy-to-make bug in real designs.
    </div>

    <h2>13.4 — What you already knew, now named</h2>
    <p>Worth pausing on: the counter (Module 2), the impulse and step (Modules 7-8), the ramp — every one of these
    is itself a form of stimulus generation, already used constantly throughout this course without being named as
    a category. This module formalizes two more, DDS and LFSR, into the same toolkit — genuinely useful whenever you
    need to feed a design something more realistic than a single hand-picked test vector.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — PHASE TRUNCATION AND SPURS</span>
      Real DDS designs almost always use a phase accumulator far wider than the sine table's address width (13.2's
      "wider accumulator, finer resolution" trade-off) — which means only the accumulator's <em>upper</em> bits ever
      reach the lookup table, and the lower bits are silently discarded every cycle. This <strong>phase
      truncation</strong> isn't free: it introduces small, deterministic phase errors that show up in the output
      spectrum as unwanted low-level tones called <strong>spurs</strong>, quantified by a metric called
      <strong>Spurious-Free Dynamic Range (SFDR)</strong> — how far below the wanted tone the strongest spur sits.
      Techniques exist to reduce this (dithering the truncated bits, or the classic Sunderland/Nicholas error-
      feedback architectures), but the underlying trade-off — table size vs. spectral purity — never fully goes
      away. Worth knowing this exists if you ever see "SFDR" on a real DDS IP core's datasheet.
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — DDS sine wave generator</h2>
    <p>A 16-entry lookup table and a phase accumulator — the standard hardware sine-generation technique, kept
    deliberately small here for a clean, fully hand-verifiable example.</p>
    <div class="file-ref">On disk at: <b>modules/13-stimulus-generation/examples/ex1_dds_sine_gen.vhd</b></div>
    ${codeBlock("ex1_dds_sine_gen.vhd (core)", `process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            phase_acc <= (others => '0');
        else
            phase_acc <= phase_acc + unsigned(phase_inc);
        end if;
    end if;
end process;

sine_out <= std_logic_vector(SINE_LUT(to_integer(phase_acc(PHASE_WIDTH-1 downto PHASE_WIDTH-4))));`)}

    ${runCommandsWidget("ex1_dds_sine", "Simulate this example")}

    <h2>Example 2 — 4-bit maximal-length LFSR</h2>
    <p>Verified by direct simulation (not assumed from memory) to correctly cycle through all 15 nonzero states —
    see the design file's comments for the full hand-traced sequence.</p>
    <div class="file-ref">On disk at: <b>modules/13-stimulus-generation/examples/ex2_lfsr4.vhd</b></div>
    ${codeBlock("ex2_lfsr4.vhd (core)", `feedback <= state(3) xor state(0);  -- taps at positions 4 and 1

process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            state <= "1000";  -- nonzero seed — NEVER "0000"
        else
            state <= feedback & state(3 downto 1);
        end if;
    end if;
end process;`)}

    ${runCommandsWidget("ex2_lfsr4", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">WORTH WATCHING</span>
      Run this one with the GUI/waveform option and watch it cycle through all 15 states — and notice it genuinely
      never touches "0000," exactly as the theory predicts.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Add a second output to Example 1 that reads the SAME lookup table but offset by a quarter of a full cycle
      (add <code>2^(PHASE_WIDTH-2)</code> to the address before indexing) — since a cosine is just a sine shifted 90
      degrees, this gives you a genuine quadrature (I/Q) pair, sin and cos, from one shared table and phase
      accumulator. This is a direct preview of what Module 14's QPSK modulation needs both channels for.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Noisy Sine Wave Generator</h2>
    <p><strong>Target time: ~30 minutes.</strong> Combines both examples into one realistic test signal — a clean
    sine wave (Example 1) with pseudo-random noise (Example 2) added on top, using Module 5's addition bit-growth
    rule to combine them safely.</p>

    <h2>Spec</h2>
    <ol>
      <li>Instantiate <code>dds_sine_gen</code>, producing <code>sine_w</code>.</li>
      <li>Instantiate <code>lfsr4</code>, producing <code>lfsr_w</code>.</li>
      <li>Convert the LFSR's 4-bit output into a small, roughly zero-centered noise value by subtracting 8
      (giving a range of about -8 to +7, rather than a purely positive offset that would just shift the whole sine
      wave upward).</li>
      <li>Widen the sine sample by one bit and add the noise (identical bit-growth reasoning to Module 5's
      addition example).</li>
    </ol>

    <div class="callout">
      <span class="callout-label">WHY THIS IS A REALISTIC EXERCISE, NOT JUST A TOY</span>
      This is genuinely the kind of test signal you'd want for actually exercising one of Module 7-9's filters —
      feed this into your Module 7 FIR and you should be able to watch it smooth the noise while preserving the
      underlying sine shape, in a waveform, rather than just trusting pass/fail text.
    </div>

    <div class="file-ref">
      Skeleton to edit: <b>modules/13-stimulus-generation/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/13-stimulus-generation/coursework/coursework_tb.vhd</b><br>
      Also needed: both example files (compile all four together)
    </div>

    ${runCommandsWidget("coursework_m13", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="dds"></span><span>DDS instantiated and wired correctly</span></div>
      <div class="check-item"><span class="check-box" data-item="lfsr"></span><span>LFSR instantiated and wired correctly</span></div>
      <div class="check-item"><span class="check-box" data-item="noise"></span><span>LFSR output correctly converted to a zero-centered noise value</span></div>
      <div class="check-item"><span class="check-box" data-item="combine"></span><span>sine and noise correctly combined with proper bit growth</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/13-stimulus-generation/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Extend your noisy generator to produce a second, independent noise source (a differently-tapped or
      differently-seeded LFSR) added to a quadrature (cosine) DDS output, so you end up with a noisy I channel AND a
      noisy Q channel from the same design. Beyond just doubling the exercise, this is genuinely the shape of test
      stimulus Module 14's QPSK coursework will actually need.
    </div>
  `,

  quiz: [
    { q: "In Direct Digital Synthesis, what controls the output sine wave's frequency?", options: [
        "The size of the lookup table",
        "How much the phase accumulator increments each cycle — a bigger increment wraps around faster, producing a higher frequency",
        "The clock frequency alone, with no other control needed",
        "The amplitude values stored in the lookup table"
      ], correct: 1 },
    { q: "What makes an LFSR 'maximal-length'?", options: [
        "It uses the maximum possible register width supported by the FPGA",
        "With the right tap positions, it cycles through all 2^N - 1 nonzero states exactly once before repeating",
        "It generates truly random (not pseudo-random) values",
        "It requires a multiplier to compute the feedback"
      ], correct: 1 },
    { q: "Why must an LFSR's seed (and reset value) always be nonzero?", options: [
        "It's just a style convention with no functional effect",
        "A plain XOR-feedback LFSR can never escape the all-zero state — XOR of all zeros is always zero, so it would lock up there forever",
        "Nonzero seeds simulate faster than zero seeds",
        "VHDL doesn't allow signals to be initialized to all zeros"
      ], correct: 1 },
    { q: "What's the relationship between CORDIC (Module 10) and DDS+LUT (this module) for generating sin/cos values?", options: [
        "They are unrelated techniques used for completely different purposes",
        "They're alternative ways to solve the same problem — DDS+LUT trades table memory for simplicity; CORDIC trades a little latency for needing no memory at all",
        "CORDIC is strictly better in every case and DDS+LUT should never be used",
        "DDS+LUT can only generate cosine, while CORDIC can only generate sine"
      ], correct: 1 },
    { q: "Why does the coursework subtract 8 from the LFSR's 4-bit output before adding it to the sine sample?", options: [
        "To make the noise value roughly zero-centered (about -8 to +7) rather than a purely positive offset that would just shift the whole sine wave upward",
        "8 is a required constant for all LFSR outputs, by convention",
        "To convert the value from binary to decimal",
        "It has no real purpose and could be removed with no effect"
      ], correct: 0 },
    { q: "(Stretch) Why do real DDS designs use a phase accumulator considerably wider than the sine lookup table's own address width?", options: [
        "It's required by VHDL syntax rules for lookup tables",
        "A wider accumulator gives finer frequency resolution (smaller steps between selectable output frequencies) without needing a faster clock, at the cost of phase truncation spurs in the output spectrum",
        "It has no benefit and is purely a legacy convention",
        "It makes the sine table itself smaller"
      ], correct: 1 },
  ],
};

MODULE_CONTENT.m13 = M13;

// ---------- MODULE 14 CONTENT ----------
const M14 = {
  id: "m14",
  index: "M14",
  title: "Digital Modulation (QPSK)",
  tagline: "Where fixed-point, MACs, FIR filtering, and DDS all converge into an actual communications building block.",

  theoryHTML: `
    <h2>14.1 — What digital modulation is</h2>
    <p><strong>Modulation</strong> is how digital bits become a signal that can actually be transmitted — mapping
    bits onto some property of a carrier wave (its amplitude, phase, or both) that a receiver can later decode back
    into bits. <strong>QPSK</strong> (Quadrature Phase Shift Keying) is one of the simplest, most widely used digital
    modulation schemes: every symbol carries 2 bits, encoded as one of 4 possible carrier phases.</p>

    <h2>14.2 — The constellation, and I/Q representation</h2>
    <p>Rather than thinking directly in terms of "phase," it's far more convenient — and directly what hardware
    implements — to represent each symbol as a point on a 2D plane: an <strong>In-phase (I)</strong> and
    <strong>Quadrature (Q)</strong> coordinate. QPSK's constellation has exactly 4 points, one per possible 2-bit
    value, all at the same distance from the origin (constant envelope — every symbol has equal amplitude, only the
    quadrant differs):</p>
    ${codeBlock("qpsk_constellation.txt", `  bits    I      Q
  "00"  +100   +100
  "01"  -100   +100
  "11"  -100   -100
  "10"  +100   -100`)}
    <p>This module's Example 1 (the symbol mapper) is exactly this lookup, and it's <strong>Gray-coded</strong> —
    adjacent constellation points differ by only 1 bit, so if a receiver ever mistakes one phase for its nearest
    neighbor (the most likely kind of noise-induced error), that mistake costs only 1 bit wrong, not 2.</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: WHY (I, Q) COORDINATES REPRESENT A PHASE</span>
      If "carrier phase" feels abstract: picture a rotating arrow (a <strong>phasor</strong>) of fixed length,
      spinning at the carrier frequency. At any instant, that arrow's horizontal component is "I" and its vertical
      component is "Q" — exactly <code>(cos θ, sin θ)</code> for whatever angle θ it currently points at (the same
      cos/sin pair Module 10's CORDIC and Module 13's DDS both know how to generate). Changing which of the 4 QPSK
      angles the arrow points at, symbol by symbol, is "phase shift keying" made concrete — and reading off just its
      (I, Q) snapshot at each symbol instant is a complete, hardware-friendly description of that angle, with no
      trigonometry needed once the mapping table (14.2) is built.
    </div>

    ${viz("qpsk", {}, {
      title: "INTERACTIVE — THE QPSK CONSTELLATION",
      caption: "Click any constellation point (or use the buttons). Its two nearest neighbours highlight in orange — each differs by exactly one bit, which is Gray coding doing its job: the most likely kind of receiver error costs you 1 wrong bit rather than 2."
    })}

    <h2>14.3 — Why pulse shaping matters</h2>
    <p>Jumping instantly between constellation points — a hard discontinuity every symbol — wastes bandwidth: sharp
    edges in time correspond to energy spread across many frequencies (this is the frequency-domain intuition from
    Module 5's theory, applied directly here), which can spill outside your allocated transmission channel and
    interfere with neighbors. <strong>Pulse shaping</strong> — lowpass-filtering the I and Q streams before
    transmission — smooths those transitions. Real systems typically use a specifically-shaped filter (a
    "raised-cosine" filter, chosen for particular spectral properties), but any lowpass FIR does the same
    <em>job</em>, which is exactly why this module's Example 2 and coursework reuse Module 7's simple
    <code>[1,2,1]</code> kernel directly rather than building something new.</p>

    ${viz("pulseShape", {}, {
      title: "PULSE SHAPING — BEFORE AND AFTER",
      caption: "The dashed trace is what raw symbol transitions look like: instantaneous jumps. Those sharp edges are exactly what spreads energy across neighbouring frequencies. The solid trace is the same stream through Module 7's [1,2,1] FIR."
    })}

    <h2>14.4 — The full modulation equation</h2>
    <p>Once you have pulse-shaped I and Q streams, the actual transmitted signal is produced by mixing each with a
    carrier and summing:</p>
    ${codeBlock("iq_modulation_equation.txt", `tx[n] = I[n]·cos(2*pi*fc*n/fs) - Q[n]·sin(2*pi*fc*n/fs)`)}
    <p>Two multiplies and a subtract — literally a MAC-shaped computation (Module 6), driven by sine and cosine
    carriers you already know how to generate (Module 13's DDS produces the sine table directly; cosine is just the
    same table read with a quarter-cycle phase offset — or Module 10's CORDIC, rotation mode, computing both at
    once).</p>

    <div class="callout">
      <span class="callout-label">WHY THE FINAL MIXING STAGE ISN'T BUILT HERE</span>
      This module's coursework builds the complete baseband I/Q stage — mapper plus pulse shaping — which is a
      genuine, real sub-block of an actual QPSK transmitter. The final carrier-mixing step above is straightforward
      to describe and conceptually simple given everything else in this course, but verifying it correctly by hand
      (multiplying pulse-shaped values against DDS sine/cosine samples across many cycles) crosses into the same
      "harder to verify with full confidence" territory Module 10 flagged honestly for FFT. The theory above gives
      you everything you'd need to build and test it yourself as a genuine extension — ask if you'd like help with it.
    </div>

    <h2>14.5 — Everything this module actually reuses</h2>
    <p>Worth pausing on how much of this module is genuine reuse, not new material: Module 5's fixed-point
    reasoning (I/Q amplitude values), Module 6's MAC shape (the mixing equation), Module 7's exact FIR entity
    (pulse shaping, compiled directly from its own folder), Module 13's DDS (carrier generation), and Module 10's
    CORDIC (an alternative way to get the same carriers). A real QPSK transmitter genuinely is built this way — as
    an assembly of well-understood, independently verified DSP building blocks, not one enormous bespoke design.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — WHY RAISED-COSINE, SPECIFICALLY</span>
      <p style="margin-bottom:10px;">14.3 mentioned real systems use a "raised-cosine" pulse shape rather than an
      arbitrary lowpass filter — the reason is precise, not stylistic. The <strong>Nyquist ISI criterion</strong>
      says a pulse shape avoids <strong>Intersymbol Interference</strong> (one symbol's shaped pulse bleeding into
      the sampling instant of a neighboring symbol) if it equals exactly zero at every OTHER symbol's sampling
      instant, while still being 1 at its own. A raised-cosine filter is one of the standard, well-characterized
      pulse shapes satisfying that property, with a tunable <strong>roll-off factor</strong> trading transmitted
      bandwidth against how gently the pulse tails off — a genuine, deliberate design knob, not an arbitrary
      constant.</p>
      <p style="margin-bottom:0;"><strong>A related receiver-side idea:</strong> real QPSK receivers apply a
      <strong>matched filter</strong> — the time-reversed version of the transmit pulse shape — which is the
      mathematically optimal filter for pulling a known pulse shape back out of additive noise, and a genuinely
      standard pairing with the pulse shaping this module builds on the transmit side.</p>
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — QPSK symbol mapper</h2>
    <p>2 bits in, one of 4 constellation points out — Gray-coded, constant-envelope.</p>
    <div class="file-ref">On disk at: <b>modules/14-qpsk-modulation/examples/ex1_qpsk_symbol_mapper.vhd</b></div>
    ${codeBlock("ex1_qpsk_symbol_mapper.vhd (core)", `i_out <= std_logic_vector(to_signed(100, 8))  when bits_in = "00" else
         std_logic_vector(to_signed(-100, 8)) when bits_in = "01" else
         std_logic_vector(to_signed(-100, 8)) when bits_in = "11" else
         std_logic_vector(to_signed(100, 8));   -- bits_in = "10"`)}

    ${runCommandsWidget("ex1_qpsk_mapper", "Simulate this example")}

    <h2>Example 2 — Pulse shaping, reusing Module 7 directly</h2>
    <p>No new design file — this testbench compiles <code>fir_generic</code> straight from Module 7's own folder
    and feeds it a sequence of raw I-channel values, demonstrating what pulse shaping does to one channel before
    the coursework adds the symbol mapper and the parallel Q channel.</p>
    <div class="file-ref">
      DUT (from Module 7): <b>modules/07-fir-filters/examples/ex2_fir_generic.vhd</b><br>
      Testbench (this module): <b>modules/14-qpsk-modulation/examples/ex2_iq_pulse_shape_tb.vhd</b>
    </div>

    ${runCommandsWidget("ex2_iq_pulse_shape", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">FIRST CROSS-MODULE REUSE IN THIS COURSE</span>
      Every previous coursework reused components from within the SAME module. This is the first time a testbench
      pulls a design file in from a different module's folder entirely — exactly how a real project accumulates a
      library of trusted, reusable blocks over its lifetime, rather than rebuilding the same thing repeatedly.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Feed Example 2's pulse-shaping testbench the actual output of Example 1 (all 4 constellation points, in
      sequence, rather than a hand-picked I-channel sequence) and observe the shaped output smoothing the hard jumps
      between +100 and -100. This is precisely 14.3's "sharp transitions spread energy across frequencies" problem,
      made visible on a real constellation sequence rather than an abstract one.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — QPSK Baseband I/Q Generator</h2>
    <p><strong>Target time: ~30 minutes.</strong> Combines Example 1 (the mapper) with TWO instances of Module 7's
    <code>fir_generic</code> — one per channel — into a complete baseband I/Q stage.</p>

    <h2>Spec</h2>
    <ol>
      <li>Instantiate <code>qpsk_symbol_mapper</code>, producing <code>i_raw</code>/<code>q_raw</code> from
      <code>bits_in</code>.</li>
      <li>Instantiate <code>fir_generic</code> <strong>twice</strong> (default generics both times) — once fed by
      <code>i_raw</code> producing <code>i_shaped</code>, once fed by <code>q_raw</code> producing
      <code>q_shaped</code>.</li>
    </ol>
    <p>Both filter instances are genuinely independent hardware — two separate delay lines, two separate sets of
    multipliers — even though they share identical structure and coefficients.</p>

    <div class="file-ref">
      Skeleton to edit: <b>modules/14-qpsk-modulation/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/14-qpsk-modulation/coursework/coursework_tb.vhd</b><br>
      Also needed: <b>modules/14-qpsk-modulation/examples/ex1_qpsk_symbol_mapper.vhd</b> and
      <b>modules/07-fir-filters/examples/ex2_fir_generic.vhd</b> (compile both too)
    </div>

    ${runCommandsWidget("coursework_m14", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="mapper"></span><span>symbol mapper instantiated and wired correctly</span></div>
      <div class="check-item"><span class="check-box" data-item="firi"></span><span>I-channel FIR instantiated and wired correctly</span></div>
      <div class="check-item"><span class="check-box" data-item="firq"></span><span>Q-channel FIR instantiated and wired correctly (a genuinely separate instance, not shared)</span></div>
      <div class="check-item"><span class="check-box" data-item="testbench"></span><span>coursework_tb.vhd runs clean across all 6 test symbols</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/14-qpsk-modulation/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Instantiate Module 13's <code>lfsr4</code> and add a small zero-centered noise value (13's -8 offset trick)
      onto <code>i_raw</code> and <code>q_raw</code> BEFORE the pulse-shaping FIRs, then observe on a waveform how
      much of that noise the FIR stage attenuates versus how much survives into <code>i_shaped</code>/<code>q_shaped</code>.
      This connects Module 13's noisy stimulus directly to a realistic use for it — checking how a communications
      chain's own filtering affects noise riding on the signal it's meant to carry.
    </div>
  `,

  quiz: [
    { q: "In QPSK, how many bits does each transmitted symbol carry?", options: [
        "1 bit",
        "2 bits",
        "4 bits",
        "It varies depending on the carrier frequency"
      ], correct: 1 },
    { q: "Why is QPSK's constellation mapping Gray-coded (adjacent points differ by only 1 bit)?", options: [
        "It's purely a historical convention with no technical benefit",
        "If a receiver mistakes one phase for its nearest neighbor (the most likely kind of error), that mistake costs only 1 wrong bit instead of 2",
        "It makes the transmitter's carrier frequency easier to generate",
        "Gray coding is required by international radio regulations"
      ], correct: 1 },
    { q: "Why does jumping instantly between constellation points (no pulse shaping) waste bandwidth?", options: [
        "It doesn't actually cause any problem in real systems",
        "Sharp discontinuities in time correspond to energy spread across many frequencies, which can spill outside the allocated transmission channel",
        "Instant transitions require a faster clock than the receiver can handle",
        "It only matters for amplitude modulation, not phase modulation"
      ], correct: 1 },
    { q: "The final I/Q-to-carrier modulation equation is tx[n] = I[n]*cos(...) - Q[n]*sin(...). What kind of computation is this?", options: [
        "A pure lookup table operation with no arithmetic",
        "Structurally a MAC operation — two multiplies combined with a subtract, exactly Module 6's building block",
        "A comparison operation, similar to Module 4's priority encoder",
        "A shift-only operation with no multiplication at all"
      ], correct: 1 },
    { q: "Why does this module's coursework stop at the baseband I/Q stage rather than also building the final carrier-mixing step?", options: [
        "The carrier-mixing step is impossible to implement in VHDL",
        "Verifying it correctly by hand (multiplying pulse-shaped values against DDS carrier samples across many cycles) crosses into harder-to-verify territory, the same honest scoping choice Module 10 made for FFT",
        "QPSK transmitters never actually include a carrier-mixing stage in real hardware",
        "It would require a different FPGA part than a Zynq UltraScale+"
      ], correct: 1 },
    { q: "(Stretch) What does the Nyquist ISI criterion require of a pulse-shaping filter, specifically?", options: [
        "That it equal zero at every OTHER symbol's sampling instant while equaling 1 at its own — avoiding intersymbol interference between neighboring symbols",
        "That it have the widest possible bandwidth",
        "That it use exactly the same coefficients as Module 7's [1,2,1] kernel",
        "That it introduce as much intersymbol interference as possible for security"
      ], correct: 0 },
  ],
};

MODULE_CONTENT.m14 = M14;

// ---------- MODULE 15 CONTENT ----------
const M15 = {
  id: "m15",
  index: "M15",
  title: "Resource-Shared, FSM-Controlled Filter",
  tagline: "The capstone: nearly every module in this course, converged into one resource-conscious design.",

  theoryHTML: `
    <h2>15.1 — The trade-off Module 7 never had to make</h2>
    <p>Module 7's FIR filter used one multiplier <strong>per tap</strong>, wired in parallel via
    <code>generate</code> — fast (a new result every single clock cycle), but the multiplier count scales directly
    with tap count. A 51-tap filter needs 51 multipliers running in parallel. For a high tap count, or a
    resource-constrained device, that's a real cost worth avoiding when you don't need a result every cycle.</p>

    <h2>15.2 — Resource sharing: one multiplier, reused</h2>
    <p>The alternative: <strong>one</strong> multiplier, fed a different (data, coefficient) pair each cycle via a
    multiplexer, accumulating across multiple cycles instead of computing everything at once. This trades speed for
    resources — an N-tap filter now takes roughly N cycles per result instead of 1 — a genuinely common, real FPGA
    design pattern whenever throughput requirements are relaxed enough to make the trade worthwhile.</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: THE TRADE-OFF, AS A PLAIN ANALOGY</span>
      Module 7's parallel FIR is like hiring 51 workers, one per tap, each doing exactly one multiplication and
      handing it off — everyone finishes at once, fast, but you're paying for 51 workers. This module's design is
      one worker doing all 51 multiplications themselves, one after another, into the same running total — slower
      to finish (51 turns instead of 1), but only ever needing one worker's desk and one calculator. Neither
      approach is "better" in the abstract — which one makes sense depends entirely on whether you actually need a
      brand-new result every single clock cycle, or can comfortably wait several cycles for each one.
    </div>

    ${viz("resourceShare", {}, {
      title: "ANIMATED — THE CAPSTONE TRADE-OFF, RUNNING",
      caption: "One filter computation, both architectures at once. The parallel version finishes in a single cycle using three multipliers; the shared version takes three cycles using one, with the FSM stepping its mux through the taps. Same answer, completely different silicon cost."
    })}

    <h2>15.3 — The FSM's job: sequencing the mux</h2>
    <p>Something has to decide, cycle by cycle, which (data, coefficient) pair the shared multiplier sees next, and
    when the final result is ready — exactly Module 3's two-process FSM pattern, reused here to control a datapath
    rather than just produce a simple output. This is genuinely what the "FSM-controlled" half of this module's
    title means: the FSM doesn't do any arithmetic itself, it just sequences which data the shared hardware sees.</p>

    <h2>15.4 — Everything this design pulls together</h2>
    <p>Worth naming explicitly, since this is the actual point of a capstone: Module 3's two-process FSM structure,
    Module 5's fixed-point reasoning (widths, the accumulator), Module 6's MAC shape (multiply then accumulate,
    just time-multiplexed instead of pipelined), and Module 7's filter coefficients — reused, not reinvented. This
    module doesn't teach a single new VHDL construct; it's entirely about combining constructs you already have
    into a genuinely different hardware trade-off than anything built so far.</p>

    <div class="callout">
      <span class="callout-label">A DELIBERATE SCOPING CHOICE</span>
      This module's design is a "single-shot" computation — given three samples directly and a start pulse, it
      computes one filtered result and signals done, rather than continuously streaming samples through a
      shift-register delay line the way Module 7's filters did. That's deliberate: combining resource-sharing,
      FSM control, AND a continuous streaming interface all at once would multiply the complexity (and the risk of
      a subtle bug) considerably. This version isolates the resource-sharing/FSM lesson cleanly. Extending it to a
      continuously streaming version — reintroducing Module 7's tapped delay line, now read out one tap at a time
      instead of all at once — is a genuinely good next step if you want to push further after this course.
    </div>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — SEEING THE TRADE-OFF IN VIVADO'S OWN NUMBERS</span>
      This module's saving isn't just theoretical — it's directly visible in Vivado's post-synthesis utilization
      report. Compile this design and Module 7's Example 2 (equivalent tap count) separately, run synthesis on each,
      and compare the DSP48 slice counts in the utilization report: the resource-shared version should show 1
      (or very few), while the parallel version scales with tap count directly. This is the single most concrete way
      to confirm the entire premise of this module rather than taking the theory's word for it. The same report
      also shows LUT and register counts — worth comparing those too, since the FSM and mux add a small amount of
      control logic the parallel version doesn't need at all.
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — Shared multiplier (datapath only)</h2>
    <p>The resource-sharing idea in isolation: a 2-way mux feeding a single multiplier, no FSM yet.</p>
    <div class="file-ref">On disk at: <b>modules/15-resource-shared-filter/examples/ex1_shared_multiplier.vhd</b></div>
    ${codeBlock("ex1_shared_multiplier.vhd (core)", `mux_a <= signed(a0) when sel = '0' else signed(a1);
mux_b <= signed(b0) when sel = '0' else signed(b1);

product <= std_logic_vector(mux_a * mux_b);  -- THE single, shared multiplier`)}

    ${runCommandsWidget("ex1_shared_mult", "Simulate this example")}

    <h2>Example 2 — Step sequencer (control only)</h2>
    <p>The FSM control pattern in isolation — Module 3's exact two-process style, sequencing through 3 steps and
    signalling done, with no real datapath attached yet.</p>
    <div class="file-ref">On disk at: <b>modules/15-resource-shared-filter/examples/ex2_step_sequencer.vhd</b></div>
    ${codeBlock("ex2_step_sequencer.vhd (core)", `case state is
    when S_IDLE  => if start = '1' then next_state <= S_STEP0; else next_state <= S_IDLE; end if;
    when S_STEP0 => next_state <= S_STEP1;
    when S_STEP1 => next_state <= S_STEP2;
    when S_STEP2 => next_state <= S_DONE;
    when S_DONE  => next_state <= S_IDLE;
end case;`)}

    ${runCommandsWidget("ex2_step_sequencer", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">WHAT'S LEFT TO COMBINE</span>
      Example 1 shows the shared hardware; Example 2 shows the sequencing. The coursework wires the sequencer's
      state directly into the mux's select logic, and adds an accumulator — turning "share a multiplier" and
      "sequence through steps" into an actual filter.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Redraw Example 2's sequencer using a single generic-controlled counter (0 to NUM_TAPS-1, plus IDLE/DONE) rather
      than a fixed named-state enumeration for S_STEP0/S_STEP1/S_STEP2. Functionally identical for 3 taps, but this
      version scales to any tap count just by changing a generic — exactly the "hardcoded vs. genuinely generic"
      distinction Module 7 first raised with its own <code>for...generate</code> block, now applied to FSM states
      instead of parallel hardware instances.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — FSM-Controlled, Resource-Shared 3-Tap Filter</h2>
    <p><strong>Target time: ~30 minutes.</strong> Computes <code>h[0]*x0 + h[1]*x1 + h[2]*x2</code> for the same
    <code>h=[1,2,1]</code> kernel from Module 7 — using ONE multiplier and ONE accumulator instead of three
    parallel multipliers, sequenced by an FSM identical in structure to Example 2's.</p>

    <h2>Spec</h2>
    <p>The FSM is given, exactly matching Example 2. Fill in:</p>
    <ol>
      <li>The datapath mux (<code>mux_x</code>, <code>mux_h</code>) — selecting which sample and coefficient feed
      the shared multiplier, based on the current state (<code>S_MAC0</code> → tap 0, etc.) — directly extending
      Example 1's 2-way mux idea to 3 ways.</li>
      <li>The accumulator process — clearing on a new <code>start</code>, accumulating during the three MAC states,
      holding otherwise.</li>
    </ol>

    <div class="file-ref">
      Skeleton to edit: <b>modules/15-resource-shared-filter/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/15-resource-shared-filter/coursework/coursework_tb.vhd</b>
    </div>

    ${runCommandsWidget("coursework_m15", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="mux"></span><span>mux correctly selects (x0,H0), (x1,H1), (x2,H2) across the three MAC states</span></div>
      <div class="check-item"><span class="check-box" data-item="clear"></span><span>accumulator correctly clears when a new computation starts</span></div>
      <div class="check-item"><span class="check-box" data-item="accumulate"></span><span>accumulator correctly sums across all three MAC states</span></div>
      <div class="check-item"><span class="check-box" data-item="reuse"></span><span>a second computation, right after the first, produces the correct new result — confirming genuine reuse</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/15-resource-shared-filter/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL — THE COURSE'S FINAL CHALLENGE</span>
      Generalize this entire design to an arbitrary <code>NUM_TAPS</code> generic: replace the fixed S_MAC0/S_MAC1/
      S_MAC2 states with a counter-driven state machine (the sequencer redesign from the examples tab's stretch),
      index into <code>x</code>/<code>H</code> arrays using that counter instead of named states, and confirm your
      testbench (extended to a 5-tap kernel, e.g. Module 7's own <code>[1,2,3,2,1]</code>) still produces the correct
      result. Pulling this off means you've genuinely combined Module 3's FSMs, Module 6's MAC shape, and Module 7's
      generic/generate reasoning into one design that scales the way real reusable IP has to — a fitting way to close
      out the syllabus.
    </div>
  `,

  quiz: [
    { q: "What does a resource-shared filter design trade away, compared to Module 7's fully-parallel FIR?", options: [
        "Correctness — resource-shared filters are inherently less accurate",
        "Throughput — an N-tap filter now takes roughly N cycles per result instead of producing one every cycle, in exchange for needing far fewer multipliers",
        "Nothing — there is no real trade-off involved",
        "The ability to use fixed-point arithmetic at all"
      ], correct: 1 },
    { q: "In this module's design, what is the FSM actually responsible for?", options: [
        "Performing the multiply and accumulate operations itself",
        "Sequencing which data/coefficient pair the shared multiplier sees each cycle, and signalling when the final result is ready — no arithmetic of its own",
        "Storing the filter coefficients in a lookup table",
        "Generating the clock signal for the rest of the design"
      ], correct: 1 },
    { q: "Why does this module's design compute one result from 3 directly-supplied samples, rather than continuously streaming samples through a delay line like Module 7?", options: [
        "Streaming interfaces are impossible to combine with FSM control",
        "Combining resource-sharing, FSM control, AND a continuous streaming interface all at once would multiply complexity and risk considerably — this version isolates the core lesson cleanly",
        "The Zynq UltraScale+ does not support streaming designs",
        "It's mathematically impossible to time-multiplex a streaming filter"
      ], correct: 1 },
    { q: "The coursework's accumulator process clears itself when 'state=S_IDLE and start=1'. Why check both conditions rather than just start='1'?", options: [
        "It's unnecessary — checking start alone would work identically",
        "Because start might be observed while genuinely in another state due to signal timing, so checking state=S_IDLE too ensures the clear only happens at the correct, intended moment — beginning a fresh computation",
        "VHDL requires at least two conditions in every if statement",
        "S_IDLE has no real significance and the check could reference any state"
      ], correct: 1 },
    { q: "Which earlier modules does this capstone design most directly combine?", options: [
        "Module 1 (combinational logic) and Module 4 (testbenches) only",
        "Module 3 (two-process FSMs), Module 5 (fixed-point/width reasoning), Module 6 (the MAC shape), and Module 7 (filter coefficients)",
        "Only Module 7 (FIR filters) — the other modules are unrelated",
        "Module 11 (CDC) and Module 12 (AXI4-Stream) exclusively"
      ], correct: 1 },
    { q: "(Stretch) What's the most concrete, direct way to confirm this module's resource-sharing design actually uses fewer DSP48 slices than Module 7's parallel FIR for the same tap count?", options: [
        "Compare the two designs' post-synthesis utilization reports in Vivado — the shared version should show roughly 1 DSP48 slice used, the parallel version one per tap",
        "Trust the theory tab's explanation without checking further, since simulation can't show resource usage",
        "Count the lines of VHDL code in each file",
        "Run both testbenches and compare how long the simulation takes to execute"
      ], correct: 0 },
  ],
};

MODULE_CONTENT.m15 = M15;

// ---------- MODULE 16 CONTENT ----------
const M16 = {
  id: "m16",
  index: "M16",
  title: "UART Communication",
  tagline: "The simplest real embedded interface there is — and the first time this course's hardware has to talk to something that doesn't share its clock.",

  theoryHTML: `
    <h2>16.1 — What UART is, and why it needs no shared clock</h2>
    <p>A <strong>UART</strong> (Universal Asynchronous Receiver/Transmitter) sends bytes one bit at a time over a
    single wire, with no separate clock line at all — "asynchronous" is the operative word. Both ends simply agree,
    in advance, on a <strong>baud rate</strong> (bits per second) and a <strong>frame shape</strong>, then each side
    free-runs its own local timing from that agreement alone. This is exactly how a USB-to-serial adapter, a GPS
    module, or a debug console talks to an FPGA — no shared PLL, no negotiation, just two wires (TX and RX) and a
    prior agreement on timing.</p>

    <h2>16.2 — The frame</h2>
    <p>The line idles <strong>high</strong>. One UART frame, in order:</p>
    ${codeBlock("uart_frame.txt", `idle(1) -> START(0) -> bit0 -> bit1 -> ... -> bit7 -> STOP(1) -> idle(1)...`)}
    <p>A <strong>start bit</strong> (the line dropping to 0) tells the receiver "a byte begins now." Then 8 data
    bits, <strong>LSB first</strong> — the opposite convention from SPI (Module 18), worth remembering precisely
    because it trips people up when working with both interfaces in the same project. Finally a <strong>stop
    bit</strong> (the line returning to 1) — really just a guaranteed idle period confirming the frame ended cleanly.
    That's the entire protocol: one start bit, eight data bits, one stop bit, repeat.</p>

    ${viz("uartFrame", { byte: 0x53 }, {
      title: "INTERACTIVE — BUILD A FRAME, BIT BY BIT",
      caption: "Set a byte value, then press PLAY or STEP. Watch the frame assemble on the TX line (start bit, then LSB-first data, then stop bit), and watch the receiver's decoded byte reassemble in step, one confirmed bit at a time."
    })}

    <h2>16.3 — Generating a bit period: the baud tick</h2>
    <p>Both TX and RX need to know how many system clock cycles make up one bit period. In a real design this is a
    generic computed as <code>CLKS_PER_BIT = CLK_FREQ_HZ / BAUD_RATE</code> (e.g. 100 MHz / 115200 baud ≈ 868). This
    module's examples use a small <code>CLKS_PER_BIT</code> generic directly (4, by default) — the same "small
    numbers, same structure" approach Module 9's CIC decimator used for its decimation factor, so a full frame only
    takes a few dozen clock edges to simulate and trace by hand.</p>

    <h2>16.4 — Transmitting: a shift-out FSM</h2>
    <p>The transmitter is a small FSM (IDLE → START_BIT → DATA_BITS → STOP_BIT) plus a bit-period counter — you've
    built exactly this shape of state machine before, in Module 3. Each state holds the line at the right level for
    exactly <code>CLKS_PER_BIT</code> cycles, then advances. The 8 data bits are just Module 2's shift register
    concept again, read out one bit per counter rollover instead of all at once.</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: WHY LSB FIRST, AND WHY "ASYNCHRONOUS" DOESN'T MEAN "UNTIMED"</span>
      UART sends the least-significant bit first purely by historical convention (it traces back to how early
      hardware shift registers were wired) — there's no deeper reason, but it's a fact you have to know, not derive.
      And "asynchronous" doesn't mean timing doesn't matter — it means there's no shared clock <em>wire</em>. Timing
      matters enormously: both ends must agree on the baud rate closely enough (typically within a percent or two)
      that neither side's frame overruns before the other's counter finishes. The lack of a shared clock is exactly
      why the receiver — not the transmitter — carries almost all of this module's real complexity.
    </div>

    <h2>16.5 — Receiving: finding the start bit, then sampling at the middle</h2>
    <p>The receiver has no clock in common with whatever is sending it data, so it can't simply sample on every
    edge — it has to find the start bit itself (a falling edge while idle), then sample every following bit at its
    <strong>midpoint</strong>: as far from both surrounding edges as possible, the most timing-tolerant instant in
    the whole bit period. Concretely: wait half a bit period from the falling edge (confirming, at that midpoint,
    that it's really a start bit and not a glitch), then every subsequent midpoint is exactly one full bit period
    later — a plain counter keeps every following sample centred without ever needing to look at the line to
    resynchronise again.</p>
    ${codeBlock("rx_midpoint_idea.vhd", `-- after the start bit's midpoint is confirmed, every later bit's
-- midpoint is just "one more full bit period from here" — no
-- re-synchronisation needed until the next frame starts
if clk_count = CLKS_PER_BIT - 1 then
    clk_count <= 0;
    shift_reg(bit_index) <= rx;   -- sampled exactly at this bit's midpoint
    ...`)}

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — WHY MIDPOINT SAMPLING TOLERATES CLOCK MISMATCH</span>
      Two independent clocks are never in <em>perfect</em> agreement — a receiver's idea of "one bit period" will
      always drift slightly from the transmitter's. Sampling at the midpoint is what makes standard UART tolerate
      this in practice: as long as the two clocks agree closely enough that the accumulated drift across 10 bit
      periods (start + 8 data + stop) stays well under half a bit period, every sample still lands on the correct
      side of the bit. This is also exactly why UART frames are kept short (one byte at a time, framed individually)
      rather than sending, say, a 64-byte block with only one start bit — drift has far less distance to accumulate
      before the next resynchronising start bit comes along.
    </div>

    <h2>16.6 — What this module doesn't cover</h2>
    <p>Real UART peripherals commonly add a <strong>parity bit</strong> (a simple error-detection bit inserted
    before the stop bit), <strong>hardware flow control</strong> (RTS/CTS lines, letting a receiver signal "pause" —
    conceptually similar to Module 12's TREADY backpressure, just on dedicated wires instead of inside the same
    protocol), and a small <strong>FIFO</strong> on each side so software doesn't have to service every single byte
    the instant it arrives. This module's examples cover the framing and sampling fundamentals underneath all of
    that — worth knowing the boundary exists before assuming a plain UART core does more than it does.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — WHERE UART SHOWS UP IN PRACTICE</span>
      Nearly every microcontroller and FPGA dev board exposes at least one UART, usually wired to a USB-to-serial
      chip for a debug console — it's very likely the first interface you'll bring up on real hardware, precisely
      because it needs no protocol negotiation, no addressing, nothing beyond an agreed baud rate. GPS receivers,
      Bluetooth/Wi-Fi modules, and countless sensors default to a UART interface for exactly this reason: it's the
      lowest common denominator two arbitrary devices can almost always talk over.
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — UART Transmitter</h2>
    <p>Shifts one byte out onto <code>tx</code> as a complete frame: start bit, 8 data bits LSB-first, stop bit.</p>
    <div class="file-ref">On disk at: <b>modules/16-uart-communication/examples/ex1_uart_tx.vhd</b></div>
    ${codeBlock("ex1_uart_tx.vhd (core)", `when DATA_BITS =>
    tx_reg <= shift_reg(bit_index);           -- LSB (bit 0) first
    if clk_count = CLKS_PER_BIT - 1 then
        clk_count <= 0;
        if bit_index = 7 then
            state <= STOP_BIT;
        else
            bit_index <= bit_index + 1;
        end if;
    else
        clk_count <= clk_count + 1;
    end if;`)}

    ${runCommandsWidget("ex1_uart_tx", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">HOW THE TESTBENCH VERIFIES THIS</span>
      It sends the byte 0x53 and samples the <code>tx</code> line on every one of the 40 clock edges the frame
      takes (CLKS_PER_BIT=4 × 10 bit-times), comparing against a sequence worked out by hand in advance — 4 cycles
      low (start), each data bit for 4 cycles LSB-first, then 4 cycles high (stop).
    </div>

    <h2>Example 2 — UART Receiver</h2>
    <p>Recovers a byte from <code>rx</code>: finds the start bit, samples every following bit at its midpoint, and
    pulses <code>rx_valid</code> for one cycle once a full byte has landed.</p>
    <div class="file-ref">On disk at: <b>modules/16-uart-communication/examples/ex2_uart_rx.vhd</b></div>
    ${codeBlock("ex2_uart_rx.vhd (core)", `when START_BIT =>
    if clk_count = HALF_BIT - 1 then
        if rx = '0' then                       -- confirmed at the midpoint: real start bit
            clk_count <= 0; bit_index <= 0; state <= DATA_BITS;
        else
            state <= IDLE;                       -- was just a glitch — abandon
        end if;
    else
        clk_count <= clk_count + 1;
    end if;`)}

    ${runCommandsWidget("ex2_uart_rx", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">HOW THE TESTBENCH VERIFIES THIS</span>
      It bit-bangs the exact same 40-cycle waveform Example 1's transmitter is independently verified to produce for
      0x53, straight onto <code>rx</code>, then confirms <code>rx_valid</code> pulses with <code>rx_data</code>
      exactly 0x53 — proving the receiver correctly reconstructs a transmitter's output without the two ever being
      connected in this particular test.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Edit Example 2's testbench to flip one bit deep inside the frame (e.g. change one of the data-bit groups) and
      re-run it. You should still see a clean <code>rx_valid</code> pulse — just with the wrong byte recovered —
      because this receiver design has no error detection at all (no parity, Section 16.6). Confirming that a
      corrupted frame is accepted just as readily as a correct one is a good, concrete way to see exactly what a
      parity bit would buy you.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — UART Loopback</h2>
    <p><strong>Target time: ~25 minutes.</strong> Wire Example 1 directly into Example 2 — the transmitter's
    <code>tx</code> output IS the receiver's <code>rx</code> input, a genuine single-wire serial loopback. This is
    exactly how you'd bench-test a real UART core before it ever touches actual hardware.</p>

    <h2>Spec</h2>
    <ol>
      <li>Declare one internal signal, <code>serial_line</code> (std_logic).</li>
      <li>Instantiate <code>uart_tx</code>, with its <code>tx</code> output driving <code>serial_line</code>.</li>
      <li>Instantiate <code>uart_rx</code>, with its <code>rx</code> input driven FROM the same
      <code>serial_line</code>.</li>
    </ol>

    <div class="callout">
      <span class="callout-label">WHAT SHOULD HAPPEN</span>
      Whatever byte you send in via <code>tx_start</code>/<code>tx_data</code> should come back out via
      <code>rx_valid</code>/<code>rx_data</code>, completely unchanged — every bit the transmitter puts on the wire
      is exactly what the receiver's FSM was designed to decode.
    </div>

    <div class="file-ref">
      Skeleton to edit: <b>modules/16-uart-communication/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/16-uart-communication/coursework/coursework_tb.vhd</b><br>
      Also needed: both example files (compile all four together)
    </div>

    ${runCommandsWidget("coursework_m16", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="signal"></span><span>serial_line signal declared</span></div>
      <div class="check-item"><span class="check-box" data-item="tx"></span><span>uart_tx instantiated, tx wired to serial_line</span></div>
      <div class="check-item"><span class="check-box" data-item="rx"></span><span>uart_rx instantiated, rx wired to serial_line</span></div>
      <div class="check-item"><span class="check-box" data-item="testbench"></span><span>coursework_tb.vhd reports rx_data=0xA5 recovered correctly</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/16-uart-communication/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Add a <code>parity</code> generic to your loopback's testbench thinking, without touching the RTL: after
      confirming loopback works, sketch (on paper, or as a genuine third VHDL file if you want to build it) an
      <code>even_parity(byte)</code> function, and imagine inserting its result as a 9th shifted bit before the stop
      bit in <code>uart_tx</code>, with <code>uart_rx</code> recomputing parity over its received 8 bits and
      comparing. This is the real mechanism Section 16.6 mentions but doesn't implement — genuinely worth building
      once loopback is solid, as your own follow-on exercise beyond this course's scope.
    </div>
  `,

  quiz: [
    { q: "Why is UART called 'asynchronous'?", options: [
        "Because it never actually transmits data reliably",
        "There's no shared clock wire between transmitter and receiver — both sides agree on a baud rate in advance and free-run their own timing from it",
        "Because it can only send one bit at a time, ever",
        "Because the data bits are sent in random order"
      ], correct: 1 },
    { q: "What is the correct UART frame shape used in this module?", options: [
        "Stop bit, then data bits MSB-first, then start bit",
        "Start bit (line low), 8 data bits LSB-first, stop bit (line high)",
        "8 data bits, then a start bit, then a stop bit",
        "A shared clock pulse, then 8 data bits MSB-first"
      ], correct: 1 },
    { q: "Why does the receiver sample each data bit at its MIDPOINT rather than right at the start of the bit period?", options: [
        "It doesn't matter where it samples, midpoint is just convention",
        "The midpoint is the most timing-tolerant instant — furthest from both surrounding edges — which is what lets two independently-clocked devices tolerate small timing drift across a frame",
        "Sampling at the start would be illegal VHDL syntax",
        "It only matters for the transmitter, not the receiver"
      ], correct: 1 },
    { q: "When the receiver detects a falling edge while idle and waits half a bit period, what is it actually checking at that point?", options: [
        "Nothing — it always proceeds regardless of what it finds",
        "Whether the line is still low at the presumed start bit's midpoint — confirming a real start bit rather than a brief glitch, before committing to receive a full frame",
        "The parity of the incoming byte",
        "Whether the transmitter's clock frequency matches its own exactly"
      ], correct: 1 },
    { q: "This module's examples use a small CLKS_PER_BIT generic (default 4) rather than a real value like 868 (100MHz/115200 baud). Why?", options: [
        "Small values are required by the VHDL standard",
        "It keeps a full frame to a few dozen clock edges — easy to simulate and trace by hand — while using exactly the same FSM structure a real baud-rate divisor would use",
        "It makes the design synthesize faster on real hardware",
        "UART cannot support baud rates that require larger divisors"
      ], correct: 1 },
    { q: "(Stretch) This module's uart_rx has no parity checking. If one data bit is corrupted in transit, what happens?", options: [
        "The receiver automatically detects and corrects the error",
        "rx_valid still pulses normally, but with the wrong byte in rx_data — nothing in this design distinguishes a corrupted frame from a correct one without an added parity bit",
        "The receiver refuses to ever assert rx_valid again",
        "The stop bit check alone is enough to catch any single-bit data corruption"
      ], correct: 1 },
  ],
};

MODULE_CONTENT.m16 = M16;

// ---------- MODULE 17 CONTENT ----------
const M17 = {
  id: "m17",
  index: "M17",
  title: "GPIO Interfacing",
  tagline: "The interface every embedded project touches first — and the one that quietly needs Module 11's synchronizer every single time.",

  theoryHTML: `
    <h2>17.1 — What a GPIO pin actually is</h2>
    <p>A <strong>GPIO</strong> (General-Purpose I/O) pin is a physical FPGA/microcontroller pin that software or RTL
    can configure, per-pin, as either an <strong>output</strong> (the chip drives it) or an <strong>input</strong>
    (something external drives it, and the chip reads it back). Three pieces make this work: a <strong>direction
    register</strong> choosing output-or-input per pin, a <strong>data-out register</strong> holding what to drive
    when configured as output, and — for inputs — a way to read the physical pin's actual level back into the
    design.</p>

    <h2>17.2 — The tri-state trick, and why it needs a resolved type</h2>
    <p>A single physical wire can't be driven by two different sources at once without contention — so an output
    that's currently configured as an input must actively stop driving, not just "drive whatever." VHDL's answer is
    the <code>'Z'</code> (high-impedance) value:</p>
    ${codeBlock("tristate.vhd", `pin(i) <= data_out(i) when dir(i) = '1' else 'Z';`)}
    <p>This only works because <code>std_logic</code> is a <strong>resolved</strong> type — VHDL knows how to
    combine a <code>'Z'</code> from one driver with a real driven value from somewhere else into one sensible
    result. That resolution function is exactly what makes a shared, bidirectional <code>inout</code> port possible
    at all; an unresolved type could never support more than one driver.</p>

    ${viz("debounceFilter", {}, {
      title: "INTERACTIVE — CLICK TO BOUNCE, WATCH THE FILTER RESYNC",
      caption: "Click the noisy button rapidly (simulating mechanical bounce). The stability counter resets on every change; only once it's held steady long enough does clean_out actually move."
    })}

    <h2>17.3 — Every GPIO input needs Module 11's synchronizer</h2>
    <p>Whatever is physically connected to an input pin — a button, a sensor, another chip — has no relationship to
    this design's clock whatsoever. That is <em>exactly</em> the clock-domain-crossing problem Module 11 covered,
    and the fix is identical: every raw input pin goes through a <strong>double-flop synchronizer</strong> before
    anything downstream is allowed to look at it. This isn't a special GPIO-specific technique — it's Module 11's
    lesson, applied to the single most common place it actually shows up in a real design.</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: WHY A DIGITAL PIN NEEDS "DEBOUNCING" AT ALL</span>
      A mechanical switch or button doesn't transition cleanly the instant you press it — physically, the metal
      contacts bounce apart and together several times over a few milliseconds before settling. Electrically, that
      bounce looks exactly like several extremely fast button presses in a row. An edge-triggered design (Section
      17.4) reacting to every one of those bounces would count one physical press as several — a real, common bug
      the first time anyone wires a button to an FPGA. Debouncing (Example 2) is simply "wait until it's stopped
      moving before believing it," implemented as a stability counter that resets on every change.
    </div>

    <h2>17.4 — Debouncing: waiting for stability, not for time to pass</h2>
    <p>The debounce filter tracks how many consecutive cycles the input has held the <em>same</em> value. Any
    change resets that count to zero; only once the count reaches a threshold does the filtered output actually
    move. Bounces simply keep restarting the count — they never get the chance to accumulate enough stable cycles
    to matter.</p>
    ${codeBlock("debounce_filter.vhd (core)", `if noisy_in /= last_sample then
    counter <= 0;                  -- changed — restart the stability count
elsif counter < DEBOUNCE_CYCLES - 1 then
    counter <= counter + 1;        -- still stable, keep counting
else
    clean_reg <= noisy_in;          -- stable for long enough — accept it
end if;
last_sample <= noisy_in;`)}

    <h2>17.5 — Reacting to an edge, not a level</h2>
    <p>A "press to toggle" button (the pattern this module's coursework builds) shouldn't react to the debounced
    <em>level</em> — it should react to the debounced <em>rising edge</em>, exactly once per physical press. That
    needs one more register remembering last cycle's clean value, so the current cycle can compare against it:</p>
    ${codeBlock("edge_detect.vhd", `if clean_button = '1' and prev_clean = '0' then   -- a genuine 0->1 transition
    led_reg <= not led_reg;
end if;
prev_clean <= clean_button;                          -- always update, for next cycle's comparison`)}
    <p>Miss the <code>prev_clean</code> update, or get the comparison backwards, and a held-down button either
    never toggles or toggles every single cycle it's held — a good design to trace through by hand once, since the
    same edge-detection shape reappears constantly in real RTL.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — REAL DEBOUNCE TIMESCALES, AND WHY THIS MATTERS FOR BUTTONS SPECIFICALLY</span>
      Real mechanical bounce typically settles within 1–20 ms, depending on the switch. At a 100 MHz clock, that's
      roughly 100,000–2,000,000 cycles — <code>DEBOUNCE_CYCLES</code> would be set accordingly, nowhere near this
      module's teaching value of 4. Sensors and other chip-to-chip GPIO connections generally don't need debouncing
      at all (an electrical signal from another IC doesn't "bounce" the way a mechanical switch does) — debouncing
      is specifically a human-interface concern, for buttons and switches a person physically operates.
    </div>

    <h2>17.6 — What this module doesn't cover</h2>
    <p>Real GPIO controllers add per-pin <strong>interrupt</strong> generation (flagging a CPU the instant a pin
    changes, rather than requiring it to poll), <strong>pull-up/pull-down</strong> configuration (weak internal
    resistors defining an input's default level when nothing external is driving it), and often a memory-mapped
    register interface so software can configure direction and read/write data without custom RTL at all. This
    module's examples cover the RTL fundamentals underneath all of that.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — GPIO ON A ZYNQ ULTRASCALE+ DEVICE SPECIFICALLY</span>
      On the Zynq UltraScale+ this course targets, "GPIO" usually means the PS (Processing System) GPIO
      peripheral, configured and driven largely by software running on the ARM cores, or the PL (Programmable
      Logic) side's <code>axi_gpio</code> IP core, which wraps essentially this exact direction/data-out/
      synchronized-data-in structure behind an AXI4-Lite register interface (a simpler, address-based cousin of
      Module 12's AXI4-Stream). Recognizing that <code>axi_gpio</code>'s internals are just this module's structure,
      dressed up with a register map, is genuinely useful the first time you open its datasheet.
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — GPIO Port (direction, tri-state, synchronizer)</h2>
    <p>A generic-width GPIO port: per-bit direction control, tri-state output driving, and a double-flop
    synchronizer on every input read-back.</p>
    <div class="file-ref">On disk at: <b>modules/17-gpio-interfacing/examples/ex1_gpio_port.vhd</b></div>
    ${codeBlock("ex1_gpio_port.vhd (core)", `gen_tristate: for i in 0 to WIDTH-1 generate
    pin(i) <= data_out(i) when dir(i) = '1' else 'Z';
end generate gen_tristate;

-- Module 11's double-flop synchronizer, applied to every GPIO input:
sync1 <= pin;    -- stage 1: may be metastable if pin just changed
sync2 <= sync1;  -- stage 2: settled, safe to use`)}

    ${runCommandsWidget("ex1_gpio_port", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">HOW THE TESTBENCH VERIFIES THIS</span>
      Two independent checks: with every pin an output, the physical pin follows <code>data_out</code> immediately
      (a plain concurrent assignment, no clock involved); with every pin an input, the testbench drives the pin
      directly and confirms <code>data_in_sync</code> reflects it exactly 2 clock edges later — the synchronizer's
      known latency.
    </div>

    <h2>Example 2 — Debounce Filter</h2>
    <p>Filters a "bouncy" input down to a clean, stable signal by requiring a value to hold steady for
    <code>DEBOUNCE_CYCLES</code> consecutive cycles before accepting it.</p>
    <div class="file-ref">On disk at: <b>modules/17-gpio-interfacing/examples/ex2_debounce.vhd</b></div>
    ${codeBlock("ex2_debounce.vhd (core)", `if noisy_in /= last_sample then
    counter <= 0;
elsif counter < DEBOUNCE_CYCLES - 1 then
    counter <= counter + 1;
else
    clean_reg <= noisy_in;
end if;`)}

    ${runCommandsWidget("ex2_debounce", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">HOW THE TESTBENCH VERIFIES THIS</span>
      It feeds a hand/Python-verified bouncy sequence (several 0/1 toggles before settling high) and checks
      <code>clean_out</code> against the exact expected trace, cycle by cycle — it must stay low until the input
      has been stable for 4 full cycles, then hold high with no further chatter.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Lower <code>DEBOUNCE_CYCLES</code> to 2 and re-run Example 2's testbench unmodified. Trace by hand which
      specific bounce in the sequence would now falsely register as "stable" that didn't before — a concrete way to
      see that this generic is a genuine correctness/responsiveness trade-off, not an arbitrary tuning knob.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Debounced Button Toggles an LED</h2>
    <p><strong>Target time: ~25 minutes.</strong> Example 2's debounce filter is already instantiated for you —
    your job is the genuinely new piece: detecting the debounced signal's rising <em>edge</em> and toggling an
    output register exactly once per clean press.</p>

    <h2>Spec</h2>
    <ol>
      <li>Declare <code>prev_clean</code> and <code>led_reg</code> signals (both std_logic, default '0').</li>
      <li>In a clocked process: on reset, clear both to '0'.</li>
      <li>Otherwise: if <code>clean_button='1' and prev_clean='0'</code> (a genuine rising edge), toggle
      <code>led_reg</code>.</li>
      <li>Always update <code>prev_clean <= clean_button</code>, every cycle, so the next comparison has something
      to check against.</li>
      <li><code>led_out <= led_reg</code>.</li>
    </ol>

    <div class="callout">
      <span class="callout-label">WHAT SHOULD HAPPEN</span>
      Every clean button press flips the LED exactly once — no matter how many times the raw, bouncy input
      actually toggled getting there, and regardless of how long the button is then held.
    </div>

    <div class="file-ref">
      Skeleton to edit: <b>modules/17-gpio-interfacing/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/17-gpio-interfacing/coursework/coursework_tb.vhd</b><br>
      Also needed: <b>modules/17-gpio-interfacing/examples/ex2_debounce.vhd</b> (the debounce_filter component)
    </div>

    ${runCommandsWidget("coursework_m17", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="signals"></span><span>prev_clean and led_reg declared</span></div>
      <div class="check-item"><span class="check-box" data-item="reset"></span><span>reset clears both to '0'</span></div>
      <div class="check-item"><span class="check-box" data-item="edge"></span><span>toggles led_reg only on a genuine 0-&gt;1 edge of clean_button</span></div>
      <div class="check-item"><span class="check-box" data-item="update"></span><span>prev_clean updates every cycle, unconditionally</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/17-gpio-interfacing/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Extend your toggle logic into a 2-bit counter instead of a single toggle bit (cycling 00 → 01 → 10 → 11 → 00
      on each clean press instead of just flipping one bit) — a "press to cycle through 4 modes" pattern, common on
      real hardware (think a device with a single mode button cycling through display modes). The edge-detection
      half of your logic doesn't need to change at all; only what happens on a detected edge does.
    </div>
  `,

  quiz: [
    { q: "What makes the tri-state trick `pin(i) <= data_out(i) when dir(i)='1' else 'Z';` actually work?", options: [
        "std_logic_vector always defaults unused pins to 'Z' automatically",
        "std_logic is a RESOLVED type — VHDL knows how to combine a 'Z' from one driver with a real driven value from another into one sensible result, enabling a shared bidirectional pin",
        "It only works in testbenches, never in synthesizable RTL",
        "'Z' is treated identically to '0' by all downstream logic"
      ], correct: 1 },
    { q: "Why does every GPIO input need a double-flop synchronizer, per this module's theory?", options: [
        "It's an FPGA vendor requirement with no functional purpose",
        "Whatever drives an input pin has no relationship to this design's clock — exactly Module 11's clock-domain-crossing problem, applied to the single most common place it shows up in practice",
        "It's only needed if the input changes faster than once per second",
        "Only output pins need synchronization, never inputs"
      ], correct: 1 },
    { q: "In the debounce filter, what causes the stability counter to reset to 0?", options: [
        "A fixed timer, regardless of the input's behaviour",
        "The input changing value from what was seen last cycle (`noisy_in /= last_sample`) — any change restarts the stability count from scratch",
        "The counter never resets once started",
        "Pressing the reset button on the FPGA board"
      ], correct: 1 },
    { q: "Why does a 'press to toggle' button need to detect an EDGE rather than just react to the debounced LEVEL?", options: [
        "Levels can't be read in VHDL, only edges",
        "Reacting to the level directly would toggle continuously every cycle the button is held down, rather than exactly once per physical press",
        "There's no difference — level and edge detection produce identical behaviour",
        "Edge detection is required by the VHDL-2008 standard for all sequential logic"
      ], correct: 1 },
    { q: "What does `prev_clean <= clean_button;` (updated every cycle, unconditionally) actually provide?", options: [
        "It has no functional purpose, just a style convention",
        "A one-cycle-old copy of the clean signal, so the NEXT cycle's edge check (`clean='1' and prev_clean='0'`) has something valid to compare against",
        "It resets the debounce counter",
        "It directly drives the physical output pin"
      ], correct: 1 },
    { q: "(Stretch) This module's DEBOUNCE_CYCLES teaching value is 4. Why would a real design targeting a mechanical switch use a much larger value (e.g. 1-2 million, at 100MHz)?", options: [
        "Larger values are always better with no downside",
        "Real mechanical bounce settles over 1-20ms, which is on the order of 100,000-2,000,000 cycles at 100MHz — the teaching value of 4 is chosen purely to keep a testbench's sequence short and hand-traceable",
        "VHDL requires DEBOUNCE_CYCLES to be at least 1 million",
        "A larger value makes the design use fewer FPGA resources"
      ], correct: 1 },
  ],
};

MODULE_CONTENT.m17 = M17;

// ---------- MODULE 18 CONTENT ----------
const M18 = {
  id: "m18",
  index: "M18",
  title: "SPI Communication",
  tagline: "Full-duplex, no framing overhead, and a genuinely new idea UART never needed: agreeing on exactly when the clock ticks.",

  theoryHTML: `
    <h2>18.1 — What SPI is, and how it differs from UART</h2>
    <p><strong>SPI</strong> (Serial Peripheral Interface) is a synchronous serial protocol — unlike UART (Module
    16), there IS a shared clock wire. Four signals: <strong>SCLK</strong> (the shared clock, driven by the
    master), <strong>MOSI</strong> (Master Out, Slave In), <strong>MISO</strong> (Master In, Slave Out), and
    <strong>CS_N/SS_N</strong> (Chip Select, active low — the master asserts this to say "this transaction is for
    you specifically"). Because there's a shared clock, SPI needs no start/stop bits and no baud-rate agreement at
    all — the clock itself tells both sides exactly when to shift.</p>

    <h2>18.2 — Full duplex: both directions, every clock</h2>
    <p>The genuinely new idea versus UART: SPI is <strong>full-duplex</strong> — on every single clock edge, a bit
    shifts OUT on MOSI at the exact same time a bit shifts IN from MISO. There's no "your turn, my turn"; both
    directions move together, every clock, for as long as CS_N stays asserted. Structurally, a master and a slave
    are just two shift registers with their inputs and outputs cross-wired through MOSI and MISO — shift one bit out
    of each, into the other, on every clock.</p>

    <h2>18.3 — CPOL/CPHA: the four "modes"</h2>
    <p>Two independent bits configure exactly when data changes and when it's sampled:
    <strong>CPOL</strong> (Clock Polarity) sets whether SCLK idles low (0) or high (1);
    <strong>CPHA</strong> (Clock Phase) sets whether data is sampled on the clock's first edge after CS_N asserts
    (0) or its second (1). Four combinations, four "modes" — Mode 0 (CPOL=0, CPHA=0), the one this module's examples
    implement, is by far the most common default.</p>

    ${viz("spiModes", {}, {
      title: "INTERACTIVE — TOGGLE CPOL/CPHA, WATCH THE SAMPLING EDGE MOVE",
      caption: "Flip CPOL and CPHA independently and watch where SCLK idles and exactly which edge MOSI is sampled on. This module's examples are locked to Mode 0 (both off) — the other three modes exist because different peripherals were designed around different conventions, and there's no way to guess which one a given chip expects without reading its datasheet."
    })}

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: WHY MODE MATTERS AT ALL</span>
      Sample on the wrong edge and every bit you read back is either stale (the previous bit) or premature (the
      next one hasn't settled yet) — SPI has no framing bits to catch this the way a UART's stop bit at least hints
      something went wrong. Getting CPOL/CPHA wrong for a real peripheral typically doesn't look like an obvious
      error at all — it looks like plausible-but-wrong data, which is exactly why every SPI peripheral's datasheet
      states its required mode explicitly, and why checking it first is worth the 30 seconds it takes.
    </div>

    <h2>18.4 — MSB first (the opposite of UART)</h2>
    <p>SPI shifts <strong>MSB first</strong> — the opposite convention from UART's LSB-first framing (Module 16).
    Worth committing to memory precisely, since mixing the two up produces a byte that's bit-reversed rather than
    simply wrong, a bug that's surprisingly easy to misdiagnose as something else entirely.</p>
    ${codeBlock("shift_msb_first.vhd", `-- both master and slave: shift LEFT, discarding the old top bit
-- (already sent), inserting the newly sampled bit at the bottom
shift_reg <= shift_reg(6 downto 0) & sampled_bit;`)}

    <h2>18.5 — Chip select: framing a transaction, not a bit</h2>
    <p>Where UART frames every single byte with its own start/stop bits, SPI's CS_N frames an entire
    <strong>transaction</strong> — one byte, or a whole multi-byte burst, all under one CS_N assertion. This is also
    how SPI supports multiple peripherals on one shared SCLK/MOSI/MISO bus: give each peripheral its own CS_N line,
    and only the one currently selected pays any attention to the clock at all.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — WHY A DESELECTED SLAVE MUST IGNORE THE CLOCK</span>
      This module's <code>spi_slave_loopback</code> example makes this explicit: its process is sensitive to both
      <code>sclk</code> AND <code>cs_n</code>, and only actually shifts on a clock edge when <code>cs_n='0'</code>.
      On a real shared bus, several slaves' SCLK and MOSI lines are all tied together — if a deselected slave shifted
      on every clock edge regardless of its own CS_N, it would corrupt its own register with data meant for a
      completely different peripheral. Respecting chip select isn't optional politeness; it's what makes a shared
      bus with multiple slaves possible at all.
    </div>

    <h2>18.6 — What this module doesn't cover</h2>
    <p>Real SPI controllers commonly support all four CPOL/CPHA modes at runtime (a generic or register field, not a
    fixed choice), <strong>multiple chip selects</strong> from one controller (addressing several peripherals off
    one shared bus), and variants like <strong>Dual/Quad SPI</strong> (using 2 or 4 data lines simultaneously for
    higher throughput, common on flash memory chips). This module's examples fix Mode 0 and a single slave — enough
    to build the full-duplex shift-register mechanism correctly, which is the same mechanism every variant builds
    on.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — WHERE SPI SHOWS UP IN PRACTICE</span>
      SPI's simplicity (just shift registers and a shared clock, no baud-rate negotiation) makes it the default
      choice for high-speed, short-distance, chip-to-chip links: ADCs, DACs, SD cards, flash memory, and countless
      sensor ICs all default to SPI specifically because it needs almost no logic to implement and can run
      considerably faster than a typical UART.
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — SPI Master (Mode 0)</h2>
    <p>Generates SCLK, shifts <code>tx_data</code> out on MOSI MSB-first, and simultaneously shifts whatever arrives
    on MISO into <code>rx_data</code> — full duplex, in the same 8 clocks.</p>
    <div class="file-ref">On disk at: <b>modules/18-spi-communication/examples/ex1_spi_master.vhd</b></div>
    ${codeBlock("ex1_spi_master.vhd (core)", `when HIGH_HALF =>
    sclk_reg <= '1';
    if phase_count = 0 then
        -- sample miso right as we enter the high half — CPHA=0's
        -- "sample on the leading edge" rule
        shift_reg <= shift_reg(6 downto 0) & miso;
    end if;
    if phase_count = HALF_PERIOD - 1 then
        ...
        mosi_reg <= shift_reg(7);  -- present next bit for the coming low half`)}

    ${runCommandsWidget("ex1_spi_master", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">HOW THE TESTBENCH VERIFIES THIS</span>
      A cycle-accurate model of this exact FSM confirms the full 32-cycle transfer in advance: it checks
      <code>mosi</code> reproduces 0x5A MSB-first across all 32 cycles, <code>cs_n</code> stays low the entire
      transfer, and <code>rx_data</code> lands exactly 0xC3 (a fixed pattern presented on <code>miso</code>) the
      instant the transfer completes.
    </div>

    <h2>Example 2 — SPI Slave (loopback shift register)</h2>
    <p>Clocked entirely by an external <code>sclk</code> — a real slave has no clock of its own. Preloads a byte to
    shift out on <code>miso</code> while shifting whatever arrives on <code>mosi</code> into the very same register.</p>
    <div class="file-ref">On disk at: <b>modules/18-spi-communication/examples/ex2_spi_slave_loopback.vhd</b></div>
    ${codeBlock("ex2_spi_slave_loopback.vhd (core)", `process (sclk, cs_n)
begin
    if cs_n = '1' then
        shift_reg <= preload_data;              -- reload while deselected
    elsif rising_edge(sclk) then
        shift_reg <= shift_reg(6 downto 0) & mosi;  -- sample + shift together
    end if;
end process;
miso <= shift_reg(7);`)}

    ${runCommandsWidget("ex2_spi_slave_loopback", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">HOW THE TESTBENCH VERIFIES THIS</span>
      It hand-drives 8 clock edges directly (this entity has no clock port of its own to free-run), confirming
      <code>miso</code> reveals the preloaded byte's bits MSB-first as they're shifted, and that after all 8 clocks
      the register has been entirely displaced by the incoming byte — <code>received_data</code> ends up exactly
      equal to whatever came in on <code>mosi</code>.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Add a second <code>spi_slave_loopback</code> instance to Example 2's testbench with its own, separate
      <code>cs_n</code> signal held permanently high (deselected) throughout the whole test, sharing the same
      <code>sclk</code>/<code>mosi</code> wires as the real one. Confirm its <code>received_data</code> never
      changes from its own <code>preload_data</code> — direct, hands-on proof of Section 18.5's claim that a
      deselected slave on a shared bus genuinely ignores the clock.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Connect an SPI Master to an SPI Slave</h2>
    <p><strong>Target time: ~25 minutes.</strong> Wire Example 1 directly to Example 2. Because SPI is genuinely
    full-duplex, this single connected transfer moves data both ways at once.</p>

    <h2>Spec</h2>
    <ol>
      <li>Declare four internal signals: <code>sclk_w</code>, <code>mosi_w</code>, <code>miso_w</code>,
      <code>cs_w</code> (all std_logic).</li>
      <li>Instantiate <code>spi_master</code>, with its <code>sclk</code>/<code>mosi</code>/<code>cs_n</code> outputs
      driving your three matching internal signals, and its <code>miso</code> input driven FROM
      <code>miso_w</code>.</li>
      <li>Instantiate <code>spi_slave_loopback</code>, with its <code>cs_n</code>/<code>sclk</code>/<code>mosi</code>
      inputs driven FROM the SAME three signals, and its <code>miso</code> output driving
      <code>miso_w</code> (the "flows backward" connection).</li>
    </ol>

    <div class="callout">
      <span class="callout-label">WHAT SHOULD HAPPEN</span>
      In the same 8 clocks: the master's <code>tx_data</code> ends up in the slave's <code>received_data</code>,
      AND the slave's <code>preload_data</code> ends up in the master's <code>rx_data</code> — both bytes crossing
      at once, exactly what "full duplex" means in practice.
    </div>

    <div class="file-ref">
      Skeleton to edit: <b>modules/18-spi-communication/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/18-spi-communication/coursework/coursework_tb.vhd</b><br>
      Also needed: both example files (compile all four together)
    </div>

    ${runCommandsWidget("coursework_m18", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="signals"></span><span>sclk_w, mosi_w, miso_w, cs_w declared</span></div>
      <div class="check-item"><span class="check-box" data-item="master"></span><span>spi_master instantiated and wired correctly</span></div>
      <div class="check-item"><span class="check-box" data-item="slave"></span><span>spi_slave_loopback instantiated, miso wired "backward"</span></div>
      <div class="check-item"><span class="check-box" data-item="testbench"></span><span>coursework_tb.vhd reports both bytes swapped correctly</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/18-spi-communication/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Add a <code>NUM_BYTES</code> generic to a copy of the master, sending several bytes back-to-back under one
      continuous <code>cs_n</code> assertion (only releasing chip select after the LAST byte) instead of one byte
      per transaction. This is exactly how a real multi-byte SPI burst (e.g. reading several flash memory bytes in
      one transaction) works, and it only needs an outer byte-counter wrapped around this module's existing
      per-bit shifting logic.
    </div>
  `,

  quiz: [
    { q: "What is the key structural difference between SPI and UART?", options: [
        "SPI can only send one bit total, ever",
        "SPI has a shared clock line (SCLK) — no baud-rate agreement or start/stop framing needed, unlike UART's clockless, framed approach",
        "SPI is asynchronous and UART is synchronous",
        "There is no meaningful difference between them"
      ], correct: 1 },
    { q: "What does 'full duplex' mean in the context of SPI?", options: [
        "Data can only travel one direction at a time, alternating",
        "A bit shifts OUT on MOSI at the exact same time a bit shifts IN on MISO, every single clock edge",
        "The clock runs at double the normal frequency",
        "Two separate clock wires are required"
      ], correct: 1 },
    { q: "What do CPOL and CPHA together determine?", options: [
        "The baud rate of the transfer",
        "Whether SCLK idles high or low (CPOL) and which clock edge data is sampled on (CPHA) — together defining one of SPI's four 'modes'",
        "Whether the transfer is MSB-first or LSB-first",
        "The number of chip-select lines available"
      ], correct: 1 },
    { q: "SPI shifts data MSB-first. Why does mixing this up with UART's LSB-first convention produce a particularly confusing bug?", options: [
        "It doesn't — both conventions are actually identical",
        "The resulting byte is bit-reversed rather than simply wrong, which can look like plausible-but-incorrect data rather than an obvious failure",
        "It causes an immediate simulation crash, so it's always obvious",
        "It only affects the clock frequency, not the data"
      ], correct: 1 },
    { q: "Why must a DESELECTED SPI slave on a shared bus ignore clock edges entirely, per this module's theory?", options: [
        "It doesn't need to — CS_N has no effect on the slave's shift register",
        "Several slaves' SCLK/MOSI lines are tied together on a shared bus; if a deselected slave still shifted on every clock, it would corrupt its own register with data meant for a different peripheral",
        "Ignoring the clock while deselected saves power but has no correctness purpose",
        "Only the master needs to check chip select, never the slave"
      ], correct: 1 },
    { q: "(Stretch) This module's examples only implement Mode 0 (CPOL=0, CPHA=0). What's the practical consequence of connecting to a real peripheral that requires a different mode?", options: [
        "Nothing — all four modes are electrically identical",
        "Data would likely be sampled on the wrong edge, producing stale or premature bit values — plausible-looking but wrong data, with no framing bits (unlike UART) to signal that anything went wrong",
        "The peripheral would refuse to power on",
        "SPI automatically detects and adapts to any peripheral's required mode"
      ], correct: 1 },
  ],
};

MODULE_CONTENT.m18 = M18;

// ---------- MODULE 19 CONTENT ----------
const M19 = {
  id: "m19",
  index: "M19",
  title: "I2C Communication",
  tagline: "Two wires, several devices, and a physical trick — open-drain — that makes sharing them safe.",

  theoryHTML: `
    <h2>19.1 — What I2C is, and the physical trick that makes it work</h2>
    <p><strong>I2C</strong> (Inter-Integrated Circuit) uses just two wires — <strong>SDA</strong> (data) and
    <strong>SCL</strong> (clock) — shared by potentially many devices at once. That sharing is only safe because of
    one physical idea neither UART nor SPI needed: every device's connection is <strong>open-drain</strong> — a
    device can only actively pull a wire <strong>LOW</strong>, or release it and let an external pull-up resistor
    bring it back HIGH. No device on the bus is ever allowed to actively drive a HIGH. That single rule is what lets
    an arbitrary number of devices share the same two wires without ever risking two of them fighting over driving
    opposite levels at once.</p>

    <h2>19.2 — START and STOP: framing via unusual transitions, not dedicated bits</h2>
    <p>Everywhere else in an I2C transfer, SDA is only allowed to change while SCL is LOW — changing it while SCL is
    high would look exactly like a data bit changing mid-sample. I2C deliberately uses that exact "forbidden"
    transition as its framing signal:</p>
    ${codeBlock("i2c_conditions.txt", `START : SDA falls while SCL is HIGH   (idle -> bus now active)
STOP  : SDA rises while SCL is HIGH   (bus active -> idle again)`)}
    <p>This is the same idea as UART's start/stop bits (Module 16) — an unambiguous framing marker — just
    implemented as two specific SDA transitions instead of two dedicated bit slots.</p>

    ${viz("i2cStartStop", {}, {
      title: "INTERACTIVE — STEP THROUGH A FULL TRANSACTION",
      caption: "Step through START, 8 address+R/W bits, the ACK bit, and STOP. Watch specifically where SDA is allowed to move relative to SCL — every transition happens while SCL is low, except the two deliberate exceptions that frame the whole transaction."
    })}

    <h2>19.3 — The byte format: 7-bit address + R/W, then ACK</h2>
    <p>After START, the first byte is conventionally a 7-bit slave <strong>address</strong> plus one
    <strong>R/W bit</strong> (read or write), shifted MSB-first — same bit order as SPI (Module 18), the opposite of
    UART. After those 8 bits, the <strong>receiver</strong> (not the sender) takes over the wire for exactly one bit
    time: it pulls SDA low for <strong>ACK</strong> (acknowledged — "I'm here, I got that"), or leaves it alone
    (which the pull-up brings high) for <strong>NACK</strong> (not acknowledged — nobody answered, or the receiver
    can't continue).</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: WHY ACK IS THE SECOND GENUINELY NEW IDEA HERE</span>
      Neither UART nor SPI has anything like this: a bit in the middle of the byte stream whose <em>direction
      reverses</em> — the sender releases the wire and the receiver takes over, just for that one bit, then
      direction reverses back for the next byte. This is only possible at all because of open-drain: the sender
      simply stops actively driving (releases to 'Z'), and whatever the receiver does (or doesn't do) to the wire is
      what gets sampled. There's no dedicated "direction" signal anywhere — release-and-listen on a shared,
      open-drain wire is the entire mechanism.
    </div>

    <h2>19.4 — Generating the byte and reading the ACK</h2>
    ${codeBlock("i2c_byte_shift.vhd (core)", `-- 8 data bits, MSB-first, shifted while SCL is low, held while SCL is high
shift_reg <= shift_reg(6 downto 0) & '0';

-- then: release SDA entirely for one bit-time and just watch the wire
sda <= shift_reg(7) when drive_en = '1' else 'Z';
...
if sda = '0' then
    ack_received <= '1';   -- ACK: something pulled the line low
else
    ack_received <= '0';   -- NACK: nothing did
end if;`)}
    <p>Note the explicit <code>if sda = '0' ... else ...</code> rather than <code>not sda</code> — <code>sda</code>
    may be <code>'Z'</code> during a NACK (nothing pulling it anywhere), and VHDL's <code>not 'Z'</code> evaluates
    to <code>'X'</code> (unknown), not <code>'0'</code>. A genuine bug this module's own example code originally
    had, caught by tracing the NACK case by hand — worth remembering as a general open-drain gotcha: always compare
    explicitly against <code>'0'</code>/<code>'1'</code> rather than negating a signal that might be <code>'Z'</code>.</p>

    <h2>19.5 — This module's simplification: single master, no clock stretching</h2>
    <p>This module's examples have the master generate SCL itself, unconditionally. Real I2C allows any device —
    including a slave — to hold SCL low a little longer ("clock stretching," pausing the bus while it's not ready),
    and allows more than one master to arbitrate for the bus. Both require SCL to <em>also</em> be open-drain
    (so a slave can hold it low even while the "master" tries to release it), which this module's examples
    deliberately don't implement, to keep the core START/STOP/ACK mechanism the sole focus.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — WHY BOTH WIRES ARE OPEN-DRAIN IN A REAL I2C SYSTEM</span>
      If SCL were push-pull (only the master ever drives it), a slave could never signal "wait, I'm not ready yet."
      Making SCL open-drain too means ANY device can hold it low, and the master must not treat "SCL didn't rise
      when I released it" as a fault — it's the bus telling it to wait. This module's fixed-timing examples
      sidestep that entirely (nobody but the currently-active component ever touches SCL), which is a completely
      reasonable simplification for learning the core mechanism, but is a genuine limitation worth naming
      explicitly rather than leaving implicit.
    </div>

    <h2>19.6 — What this module doesn't cover</h2>
    <p>Real I2C controllers add <strong>multi-master arbitration</strong> (detecting and resolving two masters
    starting a transaction simultaneously), <strong>clock stretching</strong> (Section 19.5), <strong>repeated
    START</strong> (a second START without an intervening STOP, common when switching from a write to a read within
    one logical transaction), and <strong>10-bit addressing</strong> (an extension beyond the standard 7-bit
    address space). This module's examples cover the START/STOP/ACK fundamentals every one of those builds on.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — WHERE I2C SHOWS UP IN PRACTICE</span>
      I2C's two-wire, multi-device-sharing design makes it the default choice for connecting several low-speed
      sensors and small peripherals (temperature/humidity sensors, EEPROMs, real-time clocks, many display
      controllers) to one microcontroller or FPGA with minimal pin count — trading some speed (typically far
      slower than SPI) for that pin economy and native multi-device support.
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — START/STOP Condition Generator</h2>
    <p>Generates the two special bus conditions on demand: SDA falling while SCL is still high (START), and SDA
    rising while SCL is still high (STOP).</p>
    <div class="file-ref">On disk at: <b>modules/19-i2c-communication/examples/ex1_i2c_start_stop_gen.vhd</b></div>
    ${codeBlock("ex1_i2c_start_stop_gen.vhd (core)", `when S_START1 =>
    sda_reg  <= '0';   -- SDA falls; SCL still '1' -- this IS the START condition
    ...
when S_STOP2 =>
    sda_reg <= '1';    -- SDA rises; SCL still '1' -- this IS the STOP condition`)}

    ${runCommandsWidget("ex1_i2c_start_stop_gen", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">HOW THE TESTBENCH VERIFIES THIS</span>
      A cycle-accurate model of this exact FSM confirms the START condition (sda='0' while scl='1') is visible
      exactly 1 clock edge after <code>gen_start</code>, and that the STOP condition (sda='1' while scl='1') is
      visible exactly 3 clock edges after <code>gen_stop</code> — checked at precisely those edges.
    </div>

    <h2>Example 2 — Byte Shift + ACK</h2>
    <p>Shifts one byte out MSB-first, synchronized to a self-generated SCL, then releases SDA for one bit-time and
    reads back whatever it finds — ACK or NACK.</p>
    <div class="file-ref">On disk at: <b>modules/19-i2c-communication/examples/ex2_i2c_byte_shift.vhd</b></div>
    ${codeBlock("ex2_i2c_byte_shift.vhd (core)", `if bit_index = 0 then
    drive_en <= '0';           -- release sda for the ack bit
    state    <= S_ACK_LOW;
...
if sda = '0' then
    ack_reg <= '1';             -- ACK
else
    ack_reg <= '0';             -- NACK`)}

    ${runCommandsWidget("ex2_i2c_byte_shift", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">HOW THE TESTBENCH VERIFIES THIS</span>
      Two scenarios: with the testbench pulling <code>sda</code> low during the ack window,
      <code>ack_received</code> correctly reads '1' (ACK); with nothing driving it (left floating at 'Z'),
      it correctly reads '0' (NACK) — confirming the explicit <code>if sda='0'</code> comparison from Section
      19.4 handles both cases correctly, unlike the <code>not sda</code> version that doesn't.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Deliberately reintroduce the <code>not sda</code> bug from Section 19.4 into a copy of Example 2, then
      re-run the NACK scenario. You should see <code>ack_received</code> come back as <code>'X'</code> rather than
      a clean '0' — a concrete demonstration of exactly why explicit comparison against '0'/'1' matters whenever a
      signal might be <code>'Z'</code>.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Sequence a Full I2C Transaction</h2>
    <p><strong>Target time: ~25 minutes.</strong> Example 1 and Example 2 are already instantiated for you — your
    job is the genuinely new piece: a small FSM that sequences START, a byte-plus-ACK, and STOP into one real
    transaction, waiting on each sub-component's own handshake along the way.</p>

    <h2>Spec</h2>
    <p>Fill in the four TODO states in the given process:</p>
    <ol>
      <li><code>S_IDLE</code>: on <code>begin_tx='1'</code>, pulse <code>gen_start_p</code>, reset
      <code>delay_count</code> to 0, move to <code>S_STARTING</code>.</li>
      <li><code>S_STARTING</code>: count <code>delay_count</code> up each cycle; once it reaches
      <code>START_DELAY-1</code>, pulse <code>send_byte_p</code>, move to <code>S_SENDING</code>.</li>
      <li><code>S_SENDING</code>: wait for <code>ex2_done='1'</code> (a real handshake); when it arrives, latch
      <code>ex2_ack</code> into <code>ack_reg</code>, pulse <code>gen_stop_p</code>, move to
      <code>S_STOPPING</code>.</li>
      <li><code>S_STOPPING</code>: wait for <code>ex1_busy='0'</code>; when it drops, pulse <code>done_p</code>,
      move to <code>S_DONE</code>.</li>
    </ol>

    <div class="callout">
      <span class="callout-label">WHAT SHOULD HAPPEN</span>
      One <code>begin_tx</code> pulse produces a complete, correctly-ordered transaction: START condition, 8 bits
      of <code>tx_byte</code> shifted out MSB-first, the ACK bit sampled and latched, then STOP — with
      <code>tx_done</code> pulsing only once everything has genuinely finished.
    </div>

    <div class="file-ref">
      Skeleton to edit: <b>modules/19-i2c-communication/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/19-i2c-communication/coursework/coursework_tb.vhd</b><br>
      Also needed: both example files (compile all four together)
    </div>

    ${runCommandsWidget("coursework_m19", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="idle"></span><span>S_IDLE pulses gen_start_p on begin_tx</span></div>
      <div class="check-item"><span class="check-box" data-item="starting"></span><span>S_STARTING counts to START_DELAY-1 then pulses send_byte_p</span></div>
      <div class="check-item"><span class="check-box" data-item="sending"></span><span>S_SENDING waits for ex2_done, latches ack, pulses gen_stop_p</span></div>
      <div class="check-item"><span class="check-box" data-item="stopping"></span><span>S_STOPPING waits for ex1_busy='0' before pulsing done_p</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/19-i2c-communication/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Extend the sequencer with a <code>S_REPEATED_START</code> path: after one transaction's ACK, instead of
      always going to <code>S_STOPPING</code>, conditionally pulse <code>gen_start_p</code> again directly (a
      "repeated START," skipping the STOP entirely) when an added <code>repeated_start</code> input is high. This is
      the real mechanism Section 19.6 names but doesn't implement — genuinely useful for the common real pattern of
      writing a register address, then immediately reading its value, all within one uninterrupted bus transaction.
    </div>
  `,

  quiz: [
    { q: "What does 'open-drain' mean, and why does I2C require it?", options: [
        "Every device can drive both HIGH and LOW freely — open-drain is just a marketing term with no real constraint",
        "A device can only actively pull a wire LOW or release it (a pull-up brings it HIGH) — never drive HIGH itself. This is what lets multiple devices share the same two wires without contention",
        "It means the bus has no pull-up resistors at all",
        "It only applies to the SCL line, never SDA"
      ], correct: 1 },
    { q: "How does I2C signal a START condition?", options: [
        "A dedicated start bit, like UART's",
        "SDA falls while SCL is still HIGH — a transition that's forbidden everywhere else in a transfer, making it an unambiguous framing marker",
        "SCL rises while SDA is low",
        "Both SDA and SCL go high simultaneously"
      ], correct: 1 },
    { q: "After the 8 address+R/W bits, what happens during the ACK bit specifically?", options: [
        "The sender continues driving SDA as normal",
        "The sender releases SDA entirely (drives 'Z'), and the receiver pulls it low for ACK or leaves it alone (NACK) — direction genuinely reverses for just this one bit",
        "The clock stops entirely until software intervenes",
        "ACK is a separate wire, not part of SDA at all"
      ], correct: 1 },
    { q: "Why is `if sda = '0' then ack<='1' else ack<='0';` correct, while `ack <= not sda;` is a bug?", options: [
        "There's no real difference — both are equally correct",
        "sda may be 'Z' during a NACK (nothing driving it), and VHDL's `not 'Z'` evaluates to 'X' (unknown), not '0' — only the explicit comparison correctly treats 'Z' as NACK",
        "`not` cannot be used on std_logic signals at all",
        "The explicit form is slower to simulate, not more correct"
      ], correct: 1 },
    { q: "Why do this module's examples have the master generate SCL unconditionally, rather than making SCL open-drain too?", options: [
        "SCL is never open-drain in real I2C either",
        "It deliberately sidesteps clock stretching and multi-master arbitration (which require an open-drain SCL a slave can also hold low) to keep the core START/STOP/ACK mechanism the sole focus",
        "Open-drain SCL is impossible to implement in VHDL",
        "It has no effect on functionality either way"
      ], correct: 1 },
    { q: "(Stretch) What would happen if a DESELECTED slave's shift register still updated on every SCL edge in a naive I2C slave implementation, ignoring addressing entirely?", options: [
        "Nothing — I2C has no concept of addressing multiple slaves",
        "It would incorrectly shift in bits meant for a completely different device, since multiple slaves' SDA/SCL lines are the same shared wires — exactly the same class of bug Module 18's SPI chip-select discussion warned about",
        "The bus would automatically detect and disconnect the misbehaving slave",
        "This is only a concern for the master, never for slaves"
      ], correct: 1 },
  ],
};

MODULE_CONTENT.m19 = M19;

// ---------- MODULE 20 CONTENT ----------
const M20 = {
  id: "m20",
  index: "M20",
  title: "PWM Generation",
  tagline: "A counter and a comparator you've already built, doing something genuinely useful — plus one real trade-off and one real timing hazard.",

  theoryHTML: `
    <h2>20.1 — What PWM is</h2>
    <p><strong>PWM</strong> (Pulse-Width Modulation) is a fixed-frequency square wave whose <strong>duty
    cycle</strong> — the fraction of each period spent high — encodes an analog-like value in a purely digital
    signal. Average an LED's brightness over time, or a motor's speed, or (after a low-pass filter) recover an
    actual analog voltage, and what matters isn't any single edge — it's that average, set entirely by the duty
    cycle.</p>

    <h2>20.2 — The core structure: a counter and a comparator</h2>
    <p>A free-running counter (Module 2) counts <code>0</code> to <code>PERIOD-1</code> and wraps; the output is
    high whenever the counter is below <code>DUTY</code> (Module 1's comparator), low otherwise:</p>
    ${codeBlock("pwm_basic.vhd (core)", `pwm_out <= '1' when counter < DUTY else '0';`)}
    <p>That's the entire mechanism. Everything else in this module is about making <code>DUTY</code> safely
    changeable while the counter keeps running.</p>

    ${viz("pwmDutyCycle", {}, {
      title: "INTERACTIVE — DRAG DUTY AND PERIOD, WATCH THE AVERAGE MOVE",
      caption: "The waveform is the actual PWM output; the bar below it is the resulting average value — exactly what a motor or an LED (or a low-pass filter) would actually respond to."
    })}

    <h2>20.3 — Frequency vs. resolution: a genuine trade-off</h2>
    <p>PWM frequency = <code>CLK_FREQ_HZ / PERIOD</code>; the number of distinct duty steps available (the
    <strong>resolution</strong>) is exactly <code>PERIOD</code>. At a fixed clock frequency, raising the PWM
    frequency (to push it above the range of human hearing, say, or reduce visible LED flicker) means lowering
    <code>PERIOD</code> — which directly lowers how many distinct duty levels are available. This isn't a
    workaround-able implementation detail; it's an actual trade-off you'll hit in real designs.</p>

    <div class="callout foundation">
      <span class="callout-label">FOUNDATIONS: WHY THIS TRADE-OFF IS REAL, WITH NUMBERS</span>
      At a 100 MHz clock, <code>PERIOD=1000</code> gives a 100 kHz PWM frequency with 1000 distinct duty
      levels (fine control). Push the frequency up to 1 MHz (<code>PERIOD=100</code>) and you're down to 100 duty
      levels — coarser control, in exchange for a PWM frequency comfortably above audible range for a motor
      driver, or fast enough that an LED's flicker becomes imperceptible. Neither choice is "wrong" — it depends
      entirely on what the PWM output is actually driving.
    </div>

    <h2>20.4 — The timing hazard: changing duty while the counter is running</h2>
    <p>If a "change the duty cycle" request updates the comparator's value the instant it arrives — mid-period,
    while the counter is already partway through comparing against the OLD value — the current period ends up part
    old-duty, part new-duty: a <strong>runt pulse</strong>, neither the old value nor the new one. This is a
    genuinely real hazard, not a hypothetical: any design where duty updates asynchronously to the counter's own
    period boundary will hit it.</p>

    <h2>20.5 — The fix: double-buffering, applied to a value instead of a bit</h2>
    <p>The fix is exactly the same shape of idea as Module 17's GPIO synchronizer or Module 18's SPI mode-matching —
    control precisely <em>when</em> a value is allowed to take effect. Here: latch a new duty value into the
    register the counter actually compares against <strong>only at the counter's own wraparound</strong>:</p>
    ${codeBlock("pwm_glitchless.vhd (core)", `elsif counter = PERIOD - 1 then
    counter  <= 0;
    duty_reg <= to_integer(unsigned(new_duty));  -- latched exactly at wraparound
else
    counter <= counter + 1;
    -- duty_reg intentionally NOT touched here — holds steady all period`)}
    <p>A change arriving mid-period simply finishes out the current period completely unaffected, and only takes
    effect starting the next one — no runt pulse, ever, regardless of exactly when within a period the new value
    happened to arrive.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — "DOUBLE-BUFFERING" AS A GENERAL PATTERN</span>
      This module's <code>duty_reg</code> (the value actively used) versus <code>new_duty</code> (the value waiting
      to take effect) is the same double-buffering idea that shows up constantly in real hardware: video frame
      buffers (don't display a frame that's still being drawn), configuration registers with a "commit" pulse, and
      Module 17's GPIO synchronizer are all the same underlying principle — separate "what's in effect now" from
      "what's been requested," and control precisely when the handoff happens.
    </div>

    <h2>20.6 — What this module doesn't cover</h2>
    <p>Real PWM peripherals commonly add <strong>dead-time insertion</strong> (a small gap between complementary
    outputs driving a half-bridge, so both switches are never on simultaneously — critical for motor drivers and
    power supplies), <strong>center-aligned</strong> PWM (counting up then down instead of just wrapping, which
    changes the harmonic content of the output), and hardware fault inputs that immediately force the output safe
    regardless of the counter. This module's examples cover the counter/comparator/double-buffering fundamentals
    every one of those builds on.</p>

    <div class="callout stretch">
      <span class="callout-label">GOING FURTHER — WHERE PWM SHOWS UP IN PRACTICE</span>
      PWM is everywhere a digital system needs to control something inherently analog cheaply: LED dimming, DC
      motor speed control, servo positioning (a PWM signal at a fixed ~50 Hz frame rate, with pulse WIDTH — not
      duty cycle — encoding the commanded angle), and as the output stage of many simple audio/DAC applications
      once passed through a low-pass filter.
    </div>
  `,

  examplesHTML: `
    <h2>Example 1 — Basic PWM</h2>
    <p>The minimal counter-and-comparator PWM generator, with a fixed duty cycle set at elaboration time.</p>
    <div class="file-ref">On disk at: <b>modules/20-pwm-generation/examples/ex1_pwm_basic.vhd</b></div>
    ${codeBlock("ex1_pwm_basic.vhd (core)", `pwm_out <= '1' when counter < DUTY else '0';`)}

    ${runCommandsWidget("ex1_pwm_basic", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">HOW THE TESTBENCH VERIFIES THIS</span>
      It runs 3 full periods (PERIOD=8, DUTY=3) and checks <code>pwm_out</code> against
      <code>counter &lt; DUTY</code> on every single cycle — high for exactly the first 3 of every 8 cycles, low
      for the rest, repeating identically every period.
    </div>

    <h2>Example 2 — Glitchless PWM (double-buffered duty)</h2>
    <p>Adds a runtime-changeable <code>new_duty</code> input, latched into the comparator's actual register only at
    the counter's own wraparound.</p>
    <div class="file-ref">On disk at: <b>modules/20-pwm-generation/examples/ex2_pwm_glitchless.vhd</b></div>
    ${codeBlock("ex2_pwm_glitchless.vhd (core)", `elsif counter = PERIOD - 1 then
    counter  <= 0;
    duty_reg <= to_integer(unsigned(new_duty));  -- latched exactly at wraparound`)}

    ${runCommandsWidget("ex2_pwm_glitchless", "Simulate this example")}

    <div class="callout">
      <span class="callout-label">HOW THE TESTBENCH VERIFIES THIS</span>
      <code>new_duty</code> changes from 2 to 5 at cycle 3 — well before the counter's own wraparound, which (per a
      cycle-accurate model of this exact design) doesn't happen until cycle 7. The testbench confirms the current
      period finishes out completely at the OLD duty (unaffected by the change), and only from cycle 7 onward does
      the new duty actually take effect — exactly the glitchless behaviour Section 20.5 describes, not just
      claimed.
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH — TRY THIS YOURSELF</span>
      Remove the double-buffering from a copy of Example 2 (make <code>duty_reg</code> just directly track
      <code>new_duty</code> combinationally, with no wraparound gating at all) and re-run its testbench unmodified.
      You should see it FAIL exactly at cycle 3 — the moment <code>new_duty</code> changes mid-period — a direct,
      hands-on demonstration of the runt-pulse hazard Section 20.4 describes, not just a description of it.
    </div>
  `,

  courseworkHTML: `
    <h2>Coursework — Breathing LED</h2>
    <p><strong>Target time: ~25 minutes.</strong> Example 2's glitchless PWM core is already instantiated for you —
    your job is a small FSM that ramps the duty value up to <code>PERIOD</code>, back down to 0, and repeats: the
    classic "breathing LED" effect.</p>

    <h2>Spec</h2>
    <ol>
      <li>Declare <code>ramp_counter</code>, <code>duty_val</code>, <code>direction</code>, and <code>new_duty</code>
      signals as described in the skeleton's comments.</li>
      <li>In a clocked process: count <code>ramp_counter</code> 0 to <code>PERIOD-1</code>, wrapping each period —
      your own independent counter, since this component has no access to <code>pwm_glitchless</code>'s internal
      one.</li>
      <li>At each wrap: increment <code>duty_val</code> while <code>direction='1'</code>, UNLESS it's already at
      <code>PERIOD</code> (flip to counting down instead); symmetric logic decrementing back down to 0, where it
      flips back to counting up.</li>
      <li>Drive <code>new_duty</code> (and the exposed <code>duty_out</code>) from <code>duty_val</code>.</li>
    </ol>

    <div class="callout">
      <span class="callout-label">WHAT SHOULD HAPPEN</span>
      <code>duty_out</code> counts 1, 2, 3, ... up to <code>PERIOD</code>, then reverses: <code>PERIOD-1</code>,
      <code>PERIOD-2</code>, ... down to 0, then back up again — a continuous, glitchless triangle-wave duty cycle,
      thanks to Example 2's own double-buffering already handling the "safe update" half of the problem for you.
    </div>

    <div class="file-ref">
      Skeleton to edit: <b>modules/20-pwm-generation/coursework/coursework_skeleton.vhd</b><br>
      Self-checking testbench (don't edit): <b>modules/20-pwm-generation/coursework/coursework_tb.vhd</b><br>
      Also needed: <b>modules/20-pwm-generation/examples/ex2_pwm_glitchless.vhd</b> (the pwm_glitchless component)
    </div>

    ${runCommandsWidget("coursework_m20", "Simulate your coursework attempt")}

    <div class="checklist" id="courseworkChecklist">
      <div class="check-item"><span class="check-box" data-item="signals"></span><span>ramp_counter, duty_val, direction, new_duty declared</span></div>
      <div class="check-item"><span class="check-box" data-item="wrap"></span><span>ramp_counter correctly wraps every PERIOD cycles</span></div>
      <div class="check-item"><span class="check-box" data-item="bounce"></span><span>duty_val increments then correctly reverses at PERIOD and 0</span></div>
      <div class="check-item"><span class="check-box" data-item="drive"></span><span>new_duty and duty_out both driven from duty_val</span></div>
    </div>

    <button class="btn-secondary" onclick="toggleSolution()">SHOW / HIDE SOLUTION</button>
    <div class="reveal-box reveal-hidden" id="solutionBox">
      <div class="file-ref">Reference solution on disk at: <b>modules/20-pwm-generation/solutions/coursework_solution.vhd</b> — try it yourself first.</div>
    </div>

    <div class="callout stretch">
      <span class="callout-label">STRETCH GOAL — OPTIONAL</span>
      Add a <code>HOLD_PERIODS</code> generic that holds each duty value steady for several full PWM periods before
      advancing, instead of advancing every single period — slowing the breathing effect down to a genuinely
      visible rate on real hardware, where a raw 100 MHz-derived PWM period is far too fast for a human eye to
      perceive any transition at all.
    </div>
  `,

  quiz: [
    { q: "What determines PWM's average output value?", options: [
        "The exact voltage level of the high state alone",
        "The duty cycle — the fraction of each fixed period spent high",
        "The total number of periods elapsed since reset",
        "Whether the counter counts up or down"
      ], correct: 1 },
    { q: "What is the core structure of a basic PWM generator?", options: [
        "A shift register and a multiplexer",
        "A free-running counter (0 to PERIOD-1) and a comparator: output high while the counter is below DUTY",
        "An FSM with 8 states, one per bit",
        "A FIR filter applied to a clock signal"
      ], correct: 1 },
    { q: "At a fixed clock frequency, what happens to PWM resolution (distinct duty steps available) if you raise the PWM frequency?", options: [
        "Nothing — frequency and resolution are completely independent",
        "Resolution goes DOWN — raising frequency means lowering PERIOD, and resolution equals PERIOD exactly, a genuine trade-off",
        "Resolution always goes up along with frequency",
        "Resolution becomes undefined at high frequencies"
      ], correct: 1 },
    { q: "What is a 'runt pulse' in the context of changing PWM duty cycle?", options: [
        "A deliberately shortened pulse used for calibration",
        "The result of updating the comparator's duty value mid-period — the current period ends up part old-duty, part new-duty, matching neither value correctly",
        "A pulse that's too long rather than too short",
        "An error that only occurs at DUTY=0"
      ], correct: 1 },
    { q: "How does the glitchless design (Example 2) prevent a runt pulse?", options: [
        "It ignores any duty change request entirely",
        "It latches a new duty value into the register the counter compares against ONLY at the counter's own wraparound — a change mid-period simply waits until the next period boundary to take effect",
        "It resets the counter to 0 immediately whenever duty changes",
        "It runs the counter twice as fast to average out the change"
      ], correct: 1 },
    { q: "(Stretch) The coursework's ramp generator uses its OWN independent counter rather than reading pwm_glitchless's internal one. Why does this still stay glitchless?", options: [
        "It doesn't — the coursework's design has a hidden glitch bug",
        "Both counters share the same clock, reset, and PERIOD, so they wrap in lockstep; pwm_glitchless's own wraparound-gated latch (already proven glitchless by Example 2's testbench) is what actually protects against runt pulses, regardless of which component tracks the period boundary",
        "Glitches are only possible if a design has a single counter total",
        "The ramp generator's counter runs at a different frequency specifically to avoid glitches"
      ], correct: 1 },
  ],
};

MODULE_CONTENT.m20 = M20;

// ---------- GLOSSARY ----------
// VHDL syntax + DSP terms referenced across the course, compiled into one searchable reference.
// "module" is where each term is introduced/most relevant, used to link back via goToModuleTheory().
const GLOSSARY = [
  { term: "entity", module: "m01", def: "The black-box interface of a VHDL design unit — its ports, with no behaviour. Paired with an architecture." },
  { term: "architecture", module: "m01", def: "The implementation bound to an entity — what actually happens electrically. Dataflow, behavioural, and structural are the three styles this course uses." },
  { term: "concurrent statement", module: "m01", def: "A statement outside any process (e.g. <code>y &lt;= a and b;</code>) that executes continuously and simultaneously with every other concurrent statement — no top-to-bottom order." },
  { term: "process", module: "m02", def: "A block of sequential (top-to-bottom) VHDL, the only place assignments happen in order. Runs whenever a signal in its sensitivity list changes." },
  { term: "sensitivity list", module: "m01", def: "The list of signals in <code>process(...)</code> that trigger the process to re-run. Must include every signal read inside, or simulation can disagree with synthesized hardware." },
  { term: "signal vs. variable", module: "m02", def: "A signal's new value isn't visible until the process suspends (models a real wire's delay); a variable updates immediately within the same process execution. This distinction is Module 2's central lesson." },
  { term: "rising_edge(clk)", module: "m02", def: "The standard VHDL idiom for detecting a clock's rising edge inside a process — the trigger for essentially every register in this course." },
  { term: "generic", module: "m06", def: "A way to parameterize an entity's port widths (or other values) at instantiation time, e.g. <code>DATA_WIDTH : integer := 8</code>, letting one entity serve many configurations." },
  { term: "for...generate", module: "m07", def: "Instantiates a variable number of identical hardware structures at elaboration time, based on a generic — e.g. one multiplier per FIR tap, however many taps there are." },
  { term: "component instantiation", module: "m01", def: "Wiring up a previously-defined entity as a sub-block inside another architecture (structural style), connecting its ports via a port map." },
  { term: "std_logic / std_logic_vector", module: "m01", def: "std_logic is a single 9-value wire ('0','1','Z','X','U'...); std_logic_vector is a bus (array) of them — not inherently numeric." },
  { term: "signed / unsigned", module: "m05", def: "numeric_std types that give std_logic_vector-like buses actual numeric meaning, enabling +, -, and * with correct two's-complement or unsigned semantics." },
  { term: "VHDL-2008", module: "m01", def: "The language standard this course targets throughout — notably allows readable 'out' ports and process(all) auto-sensitivity, among other conveniences over VHDL-93/2002." },
  { term: "delta cycle", module: "m01", def: "A zero-time simulation step used to propagate signal updates within a single simulated instant, before time itself advances. Why chained concurrent assignments 'settle' correctly within one clock edge." },
  { term: "testbench", module: "m04", def: "A simulation-only VHDL file that drives a design's inputs and checks its outputs, usually reporting PASS/FAIL. Never synthesized into real hardware." },
  { term: "fixed-point / Q format", module: "m05", def: "Representing fractional numbers using integer hardware by fixing an implied binary point position, e.g. Q1.7 — the standard way FPGAs handle non-integer DSP values." },
  { term: "saturation vs. wraparound", module: "m05", def: "Two ways a fixed-width value can misbehave on overflow: wraparound silently flips to the opposite sign (dangerous); saturation clamps at the max/min representable value (a deliberate, safer choice)." },
  { term: "MAC (multiply-accumulate)", module: "m06", def: "The <code>acc &lt;= acc + (a * b)</code> pattern underlying FIR filters, correlators, and matrix multiplication — the reason FPGAs dedicate hard DSP48 silicon to it." },
  { term: "pipelining", module: "m06", def: "Splitting a long combinational chain into shorter registered stages to allow a higher clock frequency, at the cost of added latency (results take more cycles to appear)." },
  { term: "latency vs. throughput", module: "m06", def: "Latency is how long one specific result takes to appear; throughput is how often a NEW result appears. Pipelining trades latency for either unchanged or improved throughput." },
  { term: "critical path / propagation delay", module: "m06", def: "The longest chain of gate delays between two registers — the clock period must exceed it, or timing fails. What Vivado's static timing analysis checks." },
  { term: "convolution / FIR filter", module: "m07", def: "A Finite Impulse Response filter computes each output as a weighted sum of current and past inputs — mathematically the discrete convolution of the input with the coefficient sequence." },
  { term: "IIR filter / feedback", module: "m08", def: "A filter whose output depends on past OUTPUTS as well as inputs (feedback), letting it achieve a given response with far fewer coefficients than FIR — at the cost of possible instability." },
  { term: "stability / poles", module: "m08", def: "An IIR filter is stable iff every pole of its transfer function lies strictly inside the unit circle in the z-plane. Fixed-point coefficient rounding can nudge a pole across that boundary." },
  { term: "Direct Form I / II", module: "m08", def: "Two standard IIR structures; Direct Form II rearranges the computation so feedforward and feedback paths share one delay line, needing fewer registers than Direct Form I." },
  { term: "CIC filter", module: "m09", def: "Cascaded Integrator-Comb filter — changes sample rate (decimation/interpolation) using only adders and delay registers, no multipliers at all." },
  { term: "decimation / interpolation", module: "m09", def: "Decimation lowers a signal's sample rate by discarding samples; interpolation raises it by manufacturing new ones in between." },
  { term: "CORDIC", module: "m10", def: "COordinate Rotation DIgital Computer — computes rotations, sin/cos, magnitude and phase using only shifts and adds, no multiplier." },
  { term: "FFT / DFT / butterfly", module: "m10", def: "The Fast Fourier Transform computes the exact same result as the direct Discrete Fourier Transform in O(N log N) instead of O(N&sup2;), built from simple 2-in/2-out 'butterfly' combine operations." },
  { term: "twiddle factor", module: "m10", def: "One of the complex e^(-j&middot;2&pi;&middot;k/N) constants an FFT butterfly multiplies by — the value Euler's formula reduces to a cos/sin pair." },
  { term: "metastability", module: "m11", def: "An unstable, briefly-undefined flip-flop output voltage caused by sampling a changing input during setup/hold time — the core risk any clock domain crossing must guard against." },
  { term: "double-flop synchronizer", module: "m11", def: "Two flip-flops in series, both clocked by the destination domain, with no logic between them — the standard technique for safely crossing a single-bit level signal between clock domains." },
  { term: "MTBF (synchronizer)", module: "m11", def: "Mean Time Between Failures — the statistical measure of how often a synchronizer might fail to resolve metastability in time; deeper synchronizer chains push MTBF higher." },
  { term: "Gray code", module: "m11", def: "A numbering scheme where only one bit changes between consecutive values — used for multi-bit CDC (e.g. async FIFO pointers) so a synchronizer never reads a spurious in-between value." },
  { term: "AXI4-Stream / TVALID / TREADY", module: "m12", def: "The standard point-to-point streaming interface. A transfer happens exactly when TVALID (source has data) AND TREADY (destination can accept) are both high on the same cycle." },
  { term: "backpressure", module: "m12", def: "A destination's ability to say 'not yet' (TREADY low), forcing the source to hold its data stable rather than advance — never dropping or duplicating data." },
  { term: "TLAST", module: "m12", def: "An optional AXI4-Stream signal marking the final beat of a packet, turning an otherwise endless stream into discrete framed transfers." },
  { term: "DDS (Direct Digital Synthesis)", module: "m13", def: "The standard hardware technique for generating a sine wave: a free-running phase accumulator indexes into a precomputed sine lookup table; frequency is set purely by the increment size." },
  { term: "LFSR", module: "m13", def: "Linear Feedback Shift Register — a shift register with XOR feedback from specific tap positions, producing a deterministic pseudo-random bit sequence with no multiplier." },
  { term: "QPSK / constellation / I-Q", module: "m14", def: "Quadrature Phase Shift Keying encodes 2 bits per symbol as one of 4 carrier phases, represented in hardware as an (I, Q) coordinate pair rather than an angle directly." },
  { term: "pulse shaping / Nyquist ISI criterion", module: "m14", def: "Lowpass-filtering I/Q streams before transmission to avoid spreading energy across frequencies; the Nyquist criterion requires a pulse shape that's zero at every OTHER symbol's sampling instant to avoid intersymbol interference." },
  { term: "resource sharing / time-multiplexing", module: "m15", def: "Reusing one multiplier for many taps by feeding it a different (data, coefficient) pair each cycle via a mux, trading throughput (more cycles per result) for far fewer resources." },
  { term: "DSP48 slice", module: "m06", def: "Dedicated hard silicon on AMD/Xilinx FPGAs (including the Zynq UltraScale+) purpose-built for fast multiply-accumulate, including a pre-adder and internal pipeline registers." },
  { term: "UART frame (start/data/stop bits)", module: "m16", def: "Asynchronous serial framing: a start bit (line low) signals a byte begins, 8 data bits follow LSB-first, then a stop bit (line high) confirms a clean end — no shared clock wire needed." },
  { term: "midpoint sampling", module: "m16", def: "Sampling a bit at the centre of its period — the point furthest from either surrounding edge — so two independently-clocked devices can tolerate small timing drift across a frame." },
  { term: "tri-state / 'Z' (high-impedance)", module: "m17", def: "A driver actively releasing a signal rather than driving 0 or 1, letting another driver (or a pull-up resistor) determine the line's value. Requires a resolved type like std_logic to combine correctly with other drivers." },
  { term: "debounce", module: "m17", def: "Filtering a mechanical switch's rapid spurious transitions ('bounce') by requiring a value to hold stable for N consecutive cycles before accepting it." },
  { term: "CPOL / CPHA (SPI modes)", module: "m18", def: "Clock Polarity (whether SCLK idles high or low) and Clock Phase (whether data is sampled on the first or second edge per bit) — together defining one of SPI's four numbered modes; Mode 0 (both 0) is the common default." },
  { term: "full duplex", module: "m18", def: "Data moving in both directions at once — in SPI, a bit shifts out on MOSI at the same instant a bit shifts in on MISO, every single clock." },
  { term: "open-drain", module: "m19", def: "A bus discipline where a device may only actively pull a wire LOW or release it (a pull-up brings it HIGH) — never drive HIGH itself. What lets multiple I2C devices safely share the same two wires." },
  { term: "I2C START/STOP condition", module: "m19", def: "SDA falling (START) or rising (STOP) while SCL is held HIGH — the one pair of transitions forbidden everywhere else in a transfer, making them unambiguous framing markers." },
  { term: "ACK / NACK", module: "m19", def: "A receiver-driven handshake bit after each I2C byte: the receiver pulls SDA low to acknowledge (ACK) or leaves it released, read as high, to decline (NACK)." },
  { term: "duty cycle", module: "m20", def: "The fraction of each fixed PWM period spent high — the value that actually determines the signal's average, and therefore what a motor, LED, or filter downstream responds to." },
  { term: "double-buffering (glitchless update)", module: "m20", def: "Latching a new control value into the register actually used by logic ONLY at a safe boundary (e.g. a counter's wraparound), so a change arriving mid-cycle can't produce a corrupted, in-between output." },
];

// ---------- RENDERING ----------
let currentModuleId = "m01";
let currentTab = "theory";
let currentView = "module"; // "module" | "review" | "glossary"

function flatModules() {
  return SYLLABUS.flatMap(g => g.items);
}

function renderSidebar() {
  const lanesEl = document.getElementById("lanes");
  lanesEl.innerHTML = "";
  SYLLABUS.forEach(group => {
    const label = document.createElement("div");
    label.className = "lane-group-label";
    label.textContent = group.group;
    lanesEl.appendChild(label);
    group.items.forEach(mod => {
      const state = moduleState(mod);
      const lane = document.createElement("div");
      lane.className = "lane" + (currentView === "module" && mod.id === currentModuleId ? " active" : "") + (mod.state === "todo" ? " locked" : "");
      lane.innerHTML = `
        <svg class="lane-wave state-${state === 'high' ? 'high' : (state === 'low' ? 'low' : 'progress')}" viewBox="0 0 56 22">
          <path d="${waveformPath(state)}" />
        </svg>
        <div class="lane-text">
          <div class="lane-title">${mod.title}</div>
          <div class="lane-id">${mod.id.toUpperCase()}</div>
        </div>`;
      lane.addEventListener("click", () => selectModule(mod.id));
      lanesEl.appendChild(lane);
    });
  });

  const built = flatModules().filter(m => m.state === "built");
  const complete = built.filter(m => moduleState(m) === "high");
  document.getElementById("overallProgress").textContent =
    `${complete.length} / ${flatModules().length} MODULES HIGH`;

  document.getElementById("navReviewBtn").classList.toggle("active", currentView === "review");
  document.getElementById("navGlossaryBtn").classList.toggle("active", currentView === "glossary");
  const weakCount = computeWeakSpots().length;
  const badge = document.getElementById("weakSpotBadge");
  badge.hidden = weakCount === 0;
  badge.textContent = String(weakCount);
}

function waveformPath(state) {
  // low->high rising edge glyph for a completed lane; flat low for locked; half-step for in-progress
  if (state === "high") return "M2,16 L18,16 L18,6 L54,6";
  if (state === "progress") return "M2,12 L20,12 L20,9 L38,9 L38,6 L54,6";
  return "M2,16 L54,16";
}

function selectModule(id) {
  const mod = flatModules().find(m => m.id === id);
  if (!mod || mod.state === "todo") return;
  currentModuleId = id;
  currentView = "module";
  render();
}

function selectView(view) {
  currentView = view;
  render();
}

function goToModuleQuiz(id) {
  currentModuleId = id;
  currentView = "module";
  currentTab = "quiz";
  render();
}

function goToModuleTheory(id) {
  currentModuleId = id;
  currentView = "module";
  currentTab = "theory";
  render();
}

function showMainSection(view) {
  document.getElementById("tabbar").hidden = (view !== "module");
  document.getElementById("moduleHeading").hidden = (view !== "module");
  if (view !== "module") {
    ["theory","examples","coursework","quiz"].forEach(t => {
      document.getElementById("panel-" + t).hidden = true;
    });
  }
  document.getElementById("panel-review").hidden = (view !== "review");
  document.getElementById("panel-glossary").hidden = (view !== "glossary");
}

function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === tab));
  ["theory","examples","coursework","quiz"].forEach(t => {
    document.getElementById("panel-" + t).hidden = (t !== tab);
  });
  // Initialise visuals only once the panel is actually visible — SVG inside a
  // hidden element has no layout, which breaks any sizing done at init time.
  const panel = document.getElementById("panel-" + tab);
  if (panel && typeof initVisuals === "function") initVisuals(panel);
  if (panel) applyHelperUI(panel);
  if (tab === "theory" || tab === "examples") markTouched(tab);
}

// ---------- REVIEW WEAK SPOTS ----------
function computeWeakSpots() {
  const spots = [];
  flatModules().forEach(mod => {
    const content = MODULE_CONTENT[mod.id];
    const p = progress[mod.id];
    if (!content || !p || typeof p.quizAnswers !== "object" || !p.quizAnswers) return;
    Object.entries(p.quizAnswers).forEach(([qiStr, oi]) => {
      const qi = Number(qiStr);
      const q = content.quiz[qi];
      if (!q) return;
      if (Number(oi) !== q.correct) {
        spots.push({
          moduleId: mod.id,
          moduleTitle: mod.title,
          qText: q.q,
          chosenText: q.options[Number(oi)],
          correctText: q.options[q.correct],
        });
      }
    });
  });
  return spots;
}

function renderReviewView() {
  showMainSection("review");
  const spots = computeWeakSpots();
  const el = document.getElementById("panel-review");
  let html = `<div class="module-heading">
    <h1>Review Weak Spots</h1>
    <p>Every quiz question currently marked wrong, across all 15 modules — answer it again correctly on that
    module's Check tab to clear it from this list.</p>
  </div>`;
  if (spots.length === 0) {
    html += `<div class="locked-msg">No weak spots right now — either no quizzes attempted yet, or everything
      answered is currently correct. Nothing to review.</div>`;
  } else {
    html += `<div class="weak-spot-list">`;
    spots.forEach(s => {
      html += `<div class="weak-spot-item">
        <div class="weak-spot-module" onclick="goToModuleQuiz('${s.moduleId}')">${s.moduleId.toUpperCase()} — ${s.moduleTitle} &rarr;</div>
        <div class="weak-spot-q">${s.qText}</div>
        <div class="weak-spot-answer wrong">Your answer: ${s.chosenText}</div>
        <div class="weak-spot-answer right">Correct answer: ${s.correctText}</div>
      </div>`;
    });
    html += `</div>`;
  }
  el.innerHTML = html;
}

// ---------- GLOSSARY ----------
function renderGlossaryView() {
  showMainSection("glossary");
  const el = document.getElementById("panel-glossary");
  el.innerHTML = `<div class="module-heading">
      <h1>Glossary</h1>
      <p>VHDL syntax and DSP terms used across all 15 modules, in one searchable place. Click a module tag to
      jump to where a term was introduced.</p>
    </div>
    <input type="text" class="glossary-search" id="glossarySearch" placeholder="Search terms or definitions...">
    <div class="glossary-list" id="glossaryList"></div>`;
  document.getElementById("glossarySearch").addEventListener("input", (e) => paintGlossary(e.target.value));
  paintGlossary("");
}

function paintGlossary(query) {
  const q = query.trim().toLowerCase();
  const listEl = document.getElementById("glossaryList");
  const filtered = GLOSSARY.filter(g => !q || g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q));
  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="locked-msg">No terms match "${query.replace(/</g,"&lt;")}".</div>`;
    return;
  }
  listEl.innerHTML = filtered.map(g => `
    <div class="glossary-item">
      <div class="glossary-term">${g.term} <span class="glossary-tag" onclick="goToModuleTheory('${g.module}')">${g.module.toUpperCase()}</span></div>
      <div class="glossary-def">${g.def}</div>
    </div>`).join("");
}

function markTouched(field) {
  const p = progress[currentModuleId] || {};
  p[field] = true;
  progress[currentModuleId] = p;
  saveProgress(progress);
  renderSidebar();
}

function render() {
  // Cancel any animation loops from the outgoing panels before replacing their DOM.
  if (typeof destroyVisuals === "function") destroyVisuals();

  if (currentView === "review") { renderReviewView(); renderSidebar(); return; }
  if (currentView === "glossary") { renderGlossaryView(); renderSidebar(); return; }

  showMainSection("module");
  const mod = flatModules().find(m => m.id === currentModuleId);
  const content = MODULE_CONTENT[currentModuleId];
  document.getElementById("moduleIndex").textContent = mod.id.toUpperCase();
  document.getElementById("moduleTitle").textContent = mod.title;
  document.getElementById("moduleTagline").textContent = content ? content.tagline : "";

  document.getElementById("panel-theory").innerHTML = content ? content.theoryHTML : placeholderHTML();
  document.getElementById("panel-examples").innerHTML = content ? content.examplesHTML : placeholderHTML();
  document.getElementById("panel-coursework").innerHTML = content ? content.courseworkHTML : placeholderHTML();
  renderQuiz(content);

  renderSidebar();
  switchTab(currentTab);
  wireChecklist();
}

function placeholderHTML() {
  return `<div class="locked-msg">This module's content hasn't been generated yet.<br><br>
    Ask Claude (in this chat or Claude Code) to <b>"build out module ${currentModuleId}"</b> and it will add the
    theory, examples, coursework and quiz files following the same structure as Module 1.</div>`;
}

function wireChecklist() {
  const boxes = Array.from(document.querySelectorAll(".check-box"));
  // Derive the completion set from what THIS module actually declares.
  // This used to be a hardcoded list of Module 1's four items, which meant
  // modules 2-20 -- whose checklists use entirely different item names --
  // could never satisfy it, so `coursework` stayed false forever and
  // moduleState() could never return "high" for 19 of the 20 modules.
  const items = boxes.map(b => b.dataset.item).filter(Boolean);
  const allTicked = p => items.length > 0 && items.every(k => p["cw_" + k]);

  // Self-heal: anyone who ticked every box while the bug was live has the
  // individual ticks saved but coursework:false. Recompute on load so their
  // existing progress lights up without needing to re-click anything.
  const saved = progress[currentModuleId];
  if (saved && allTicked(saved) && !saved.coursework) {
    saved.coursework = true;
    saveProgress(progress);
  }

  boxes.forEach(box => {
    const key = "cw_" + box.dataset.item;
    const p = progress[currentModuleId] || {};
    if (p[key]) box.classList.add("done");
    box.onclick = () => {
      box.classList.toggle("done");
      const p2 = progress[currentModuleId] || {};
      p2[key] = box.classList.contains("done");
      p2.coursework = allTicked(p2);
      progress[currentModuleId] = p2;
      saveProgress(progress);
      renderSidebar();
    };
  });
}

function toggleSolution() {
  document.getElementById("solutionBox").classList.toggle("reveal-hidden");
}

function renderQuiz(content) {
  const el = document.getElementById("panel-quiz");
  if (!content) { el.innerHTML = placeholderHTML(); return; }
  const mod = flatModules().find(m => m.id === currentModuleId);
  let html = `<h2>Quick check — ${mod ? mod.id.toUpperCase() : ""}</h2><p>${content.quiz.length} questions. Answer all to mark this module complete on the sidebar.</p>`;
  content.quiz.forEach((q, qi) => {
    html += `<div class="quiz-q"><div class="quiz-q-text">${qi+1}. ${q.q}</div><div class="quiz-options">`;
    q.options.forEach((opt, oi) => {
      html += `<button class="quiz-option" onclick="answerQuiz(${qi},${oi})" id="q${qi}o${oi}">${opt}</button>`;
    });
    html += `</div></div>`;
  });
  html += `<div class="quiz-score" id="quizScore"></div>`;
  el.innerHTML = html;

  const p = progress[currentModuleId] || {};
  if (typeof p.quizAnswers === "object" && p.quizAnswers) {
    Object.entries(p.quizAnswers).forEach(([qi, oi]) => paintQuizAnswer(Number(qi), Number(oi)));
    updateQuizScore();
  }
}

function answerQuiz(qi, oi) {
  const content = MODULE_CONTENT[currentModuleId];
  const p = progress[currentModuleId] || {};
  p.quizAnswers = p.quizAnswers || {};
  p.quizAnswers[qi] = oi;
  const correctCount = Object.entries(p.quizAnswers).filter(([k,v]) => content.quiz[k].correct === v).length;
  p.quizScore = correctCount;
  progress[currentModuleId] = p;
  saveProgress(progress);
  paintQuizAnswer(qi, oi);
  updateQuizScore();
  renderSidebar();
}

function paintQuizAnswer(qi, chosenOi) {
  const content = MODULE_CONTENT[currentModuleId];
  const correctOi = content.quiz[qi].correct;
  content.quiz[qi].options.forEach((_, oi) => {
    const btn = document.getElementById(`q${qi}o${oi}`);
    if (!btn) return;
    btn.classList.remove("correct","incorrect");
    if (oi === correctOi) btn.classList.add("correct");
    else if (oi === chosenOi) btn.classList.add("incorrect");
  });
}

function updateQuizScore() {
  const p = progress[currentModuleId] || {};
  const content = MODULE_CONTENT[currentModuleId];
  const answered = Object.keys(p.quizAnswers || {}).length;
  const scoreEl = document.getElementById("quizScore");
  if (scoreEl) scoreEl.textContent = `Score: ${p.quizScore || 0} / ${content.quiz.length}  (${answered}/${content.quiz.length} answered)`;
}

// ---------- TAB WIRING ----------
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => switchTab(t.dataset.tab)));

// ---------- INIT ----------
render();

// Probe for the local helper, then upgrade the run widgets in place if it's
// there. Done after the first render so the app is usable immediately either
// way — the RUN buttons just appear a moment later if the helper answers.
helperProbe().then(state => {
  if (state.available) {
    document.body.classList.add("helper-live");
    const panel = document.getElementById("panel-" + currentTab);
    if (panel) applyHelperUI(panel);
  } else {
    applyHelperUI(document.getElementById("panel-" + currentTab));
  }
});
