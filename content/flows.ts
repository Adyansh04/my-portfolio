/**
 * How data moves through each project, as a small flowchart.
 *
 * One per project, keyed by its `details.mediaFolder`. They are drawn by lib/flow/draw.ts on the
 * hologram panel over each pedestal and on the project sheet. Keep them basic: six to ten boxes,
 * the real names of the parts, and the order things happen in. The order of `nodes` is the order
 * the animation lights them, so list them the way the data travels.
 *
 * Coordinates are on a 12 x 7 grid (x across, y down), measured at each box's centre. A box is 2.6
 * wide and 1 tall unless it says otherwise. `kind` picks the outline:
 *   box     a processing step            model   something learned or inferred
 *   sensor  where data comes in          store   something kept (a map, an index, a log)
 *   robot   hardware that moves          pill    a file, a topic or a result
 *   human   a person
 * An edge bends by itself; `bend` overrides it ('h', 'v', 'hv' = across then down, 'vh').
 */
export type NodeKind = 'box' | 'model' | 'sensor' | 'store' | 'robot' | 'pill' | 'human'

export interface FlowNode {
  id: string
  label: string
  sub?: string
  x: number
  y: number
  kind?: NodeKind
  w?: number
  h?: number
}
export interface FlowEdge {
  a: string
  b: string
  label?: string
  dashed?: boolean
  bend?: 'h' | 'v' | 'hv' | 'vh'
}
export interface Flow {
  /** a few words: what the diagram shows */
  caption: string
  /** outline colour of the working parts */
  accent: string
  /** colour of the data: wires, packets, models and stores */
  data: string
  nodes: FlowNode[]
  edges: FlowEdge[]
}

const ORANGE = '#ff7a1a'
const CYAN = '#4fd1ff'
const LIME = '#8ce563'
const VIOLET = '#a98bff'
const ROSE = '#ff6b8a'
const AMBER = '#f5c451'
const SKY = '#6fb6ff'

const N = (id: string, label: string, x: number, y: number, kind: NodeKind = 'box', sub?: string, w?: number, h?: number): FlowNode => ({ id, label, x, y, kind, sub, w, h })
const E = (a: string, b: string, o: Omit<FlowEdge, 'a' | 'b'> = {}): FlowEdge => ({ a, b, ...o })

export const FLOWS: Record<string, Flow> = {
  'grove-g1': {
    caption: 'From a sentence to a walking humanoid',
    accent: VIOLET,
    data: LIME,
    nodes: [
      N('you', 'You ask', 1.5, 0.9, 'human', undefined, 2.5),
      N('agent', 'NervROS', 4.5, 0.9, 'model', 'plans a mission', 2.6),
      N('bt', 'Mission tree', 7.5, 0.9, 'box', 'BehaviorTree.CPP', 2.6),
      N('world', 'canopy', 10.5, 0.9, 'store', 'rooms and objects', 2.6),
      N('lidar', 'Mid360 LiDAR', 1.6, 4.7, 'sensor', 'FAST-LIO2 odometry'),
      N('nav', 'Nav2', 4.9, 2.85, 'box', 'where to walk'),
      N('arms', 'MoveIt 2', 9.6, 2.85, 'box', '14 arm joints'),
      N('policy', 'Walking policy', 4.9, 4.7, 'model', 'learned, 50 Hz'),
      N('control', 'ros2_control', 9.6, 4.7, 'box', '29 motors, 200 Hz', 3),
      N('g1', 'Unitree G1', 7.2, 6.3, 'robot', 'MuJoCo or the real robot', 3.8),
    ],
    edges: [
      E('you', 'agent'), E('agent', 'bt'), E('world', 'bt', { dashed: true }), E('bt', 'nav', { bend: 'v' }), E('bt', 'arms', { bend: 'v' }),
      E('lidar', 'nav', { bend: 'vh' }), E('nav', 'policy', { label: '/cmd_vel' }), E('policy', 'control'), E('arms', 'control'), E('control', 'g1', { bend: 'v' }),
    ],
  },
  sighthound: {
    caption: 'One request, one approval, every ladder',
    accent: ORANGE,
    data: CYAN,
    nodes: [
      N('ask', 'One request', 1.5, 0.9, 'human'),
      N('agent', 'NervROS', 4.5, 0.9, 'model', 'plan, then approval', 2.55),
      N('tree', 'Patrol tree', 7.5, 0.9, 'box', 'BehaviorTree.CPP', 2.55),
      N('nav', 'Nav2', 10.5, 0.9, 'box', 'keep-out zones', 2.55),
      N('b2', 'Unitree B2', 10.5, 2.9, 'robot', 'one robot adapter', 2.55),
      N('lidar', 'LiDAR', 1.5, 2.9, 'sensor', 'FAST-LIO2 + SLAM', 2.55),
      N('cams', 'Five cameras', 1.5, 4.7, 'sensor', 'on the robot', 2.55),
      N('sam', 'SAM 3.1', 4.9, 4.7, 'model', 'ladders + 30 classes', 2.55),
      N('map', 'canopy', 5.9, 2.9, 'store', 'the site and its ladders', 3.4),
      N('shots', 'Photo stations', 1.5, 6.4, 'box', 'level, up, down', 2.55),
      N('review', 'Checklist review', 4.75, 6.4, 'model', '17 items, two photo sets', 2.9),
      N('rules', 'Fixed rules', 8.05, 6.4, 'box', 'uncertain = REVIEW', 2.7),
      N('out', 'Protocol', 10.9, 6.4, 'pill', 'with photos', 2),
    ],
    edges: [
      E('ask', 'agent'), E('agent', 'tree'), E('tree', 'nav'), E('nav', 'b2'), E('lidar', 'map'), E('cams', 'sam'), E('sam', 'map', { bend: 'v' }),
      E('map', 'tree', { dashed: true, bend: 'v', label: 'targets' }), E('cams', 'shots'), E('shots', 'review'), E('review', 'rules'), E('rules', 'out'),
    ],
  },
  'go2-inspection': {
    caption: 'Map it, split it, inspect it',
    accent: ORANGE,
    data: CYAN,
    nodes: [
      N('lidar', '4D LiDAR', 1.6, 1, 'sensor', 'plus odometry'),
      N('slam', 'RTAB-Map', 5.2, 1, 'box', 'map to odom'),
      N('frontier', 'Frontier explorer', 9.4, 1, 'box', 'information gain', 3.2),
      N('map', 'Saved map', 5.2, 3, 'store'),
      N('zones', 'Watershed zones', 9.4, 3, 'box', 'labelled rooms', 3.2),
      N('ask', 'Plain English', 1.6, 5, 'human', 'over MCP'),
      N('tools', 'Mission tools', 5.2, 5, 'box', '14 tools, FastMCP'),
      N('sweep', 'YOLOE sweep', 9.4, 5, 'model', '360 degrees per zone', 3.2),
      N('nav', 'Nav2', 5.2, 6.55, 'box', undefined, 2.2, 0.8),
      N('go2', 'Unitree Go2', 8.2, 6.55, 'robot', undefined, 2.5, 0.8),
      N('report', 'Zone report', 10.95, 6.55, 'pill', undefined, 2.1, 0.8),
    ],
    edges: [
      E('lidar', 'slam'), E('slam', 'frontier'), E('slam', 'map'), E('map', 'zones'), E('zones', 'sweep'), E('ask', 'tools'), E('tools', 'sweep'),
      E('tools', 'nav'), E('nav', 'go2'), E('sweep', 'report', { bend: 'v' }),
    ],
  },
  'piper-stack': {
    caption: 'One code path: mock, sim and the real arm',
    accent: CYAN,
    data: AMBER,
    nodes: [
      N('text', 'Named in text', 1.6, 0.9, 'human', undefined, 2.7),
      N('sam', 'SAM 3.1', 4.65, 0.9, 'model', 'segments it', 2.5),
      N('grasp', 'GraspGenX', 7.6, 0.9, 'model', 'proposes grasps', 2.6),
      N('lab', 'Isaac Lab', 10.6, 0.9, 'model', 'policy to ONNX', 2.5),
      N('skills', 'Skill trees', 2.6, 3.1, 'box', 'BehaviorTree.CPP', 3),
      N('moveit', 'MoveIt 2', 6.3, 3.1, 'box', 'Pilz, OMPL, IK'),
      N('control', 'ros2_control', 10.2, 3.1, 'box', '200 Hz loop', 3),
      N('mock', 'Mock arm', 3.6, 5.8, 'pill', undefined, 2.5),
      N('sim', 'Isaac Sim 6.2', 6.9, 5.8, 'pill', undefined, 2.7),
      N('arm', 'AgileX Piper', 10.2, 5.8, 'robot', 'over CAN', 3),
    ],
    edges: [
      E('text', 'sam'), E('sam', 'grasp'), E('grasp', 'skills', { bend: 'v' }), E('skills', 'moveit'), E('moveit', 'control'),
      E('lab', 'control', { dashed: true, bend: 'v', label: 'policy' }), E('control', 'mock', { bend: 'v' }), E('control', 'sim', { bend: 'v' }), E('control', 'arm'),
    ],
  },
  'ai-robotics': {
    caption: 'Pick in clutter with nothing mapped',
    accent: ORANGE,
    data: VIOLET,
    nodes: [
      N('depth', 'Depth camera', 1.7, 1.1, 'sensor'),
      N('mesh', 'NvBlox', 5.4, 1.1, 'box', 'live TSDF mesh'),
      N('rgbd', 'RGB-D frame', 1.7, 3.3, 'sensor'),
      N('pose', 'FoundationPose', 5.4, 3.3, 'model', '6D pose, zero-shot', 3),
      N('cut', 'Subtract the target', 9.6, 1.1, 'box', 'from the TSDF grid', 3.2),
      N('plan', 'MoveIt 2', 9.6, 3.6, 'box', 'clean planning scene', 3.2),
      N('sim', 'Isaac Sim', 4.4, 5.8, 'pill', 'validated here first', 3),
      N('arm', 'Pick and place', 9.6, 5.8, 'robot', undefined, 3.2),
    ],
    edges: [E('depth', 'mesh'), E('mesh', 'cut'), E('rgbd', 'pose'), E('pose', 'cut', { bend: 'h' }), E('cut', 'plan'), E('plan', 'arm'), E('sim', 'arm', { dashed: true })],
  },
  canopy: {
    caption: 'A world model on top of the SLAM map',
    accent: LIME,
    data: CYAN,
    nodes: [
      N('slam', 'SLAM map', 1.7, 1, 'sensor', 'walls only'),
      N('frames', 'RGB-D keyframes', 1.7, 3.5, 'sensor', 'what the cameras covered', 3),
      N('detect', 'SAM 3.1 or YOLOE', 1.7, 6, 'model', 'masks', 3),
      N('embed', 'SigLIP 2', 5.9, 6, 'model', 'tells objects apart', 3),
      N('world', 'World model', 5.9, 3.5, 'store', 'rooms, objects, coverage', 3.8, 1.35),
      N('explore', 'Explorer', 10.3, 1.7, 'box', 'frontiers, then cameras', 3.1),
      N('goal', 'Where is the dustbin?', 10.3, 5.3, 'pill', 'a pose facing it, for Nav2', 3.2),
    ],
    edges: [
      E('slam', 'world', { bend: 'hv', label: 'rooms' }), E('frames', 'detect'), E('detect', 'embed'), E('embed', 'world'), E('frames', 'world'),
      E('world', 'explore', { bend: 'h' }), E('world', 'goal', { bend: 'h' }),
    ],
  },
  nervros: {
    caption: 'Nothing moves until you approve it',
    accent: VIOLET,
    data: ORANGE,
    nodes: [
      N('you', 'You ask', 1.7, 1, 'human', 'app or terminal'),
      N('agent', 'Agent', 5.7, 1, 'model', 'Rust, LLM and VLM', 3),
      N('plan', 'Mission plan', 10, 1, 'box', "the robot's own skills", 3),
      N('ctx', 'Cameras and world', 5.7, 3.3, 'store', 'what it can see', 3),
      N('check', 'Checked against you', 10, 3.3, 'box', 'left or right, how far', 3),
      N('ok', 'You approve', 10, 5.7, 'human', undefined, 3),
      N('exec', "Robot's executor", 5.7, 5.7, 'box', 'hash, allowlist, caps', 3),
      N('robot', 'Nav2 and MoveIt', 1.7, 5.7, 'robot', 'the robot moves'),
      N('report', 'Report', 1.7, 3.3, 'pill', 'a camera check agrees'),
    ],
    edges: [
      E('you', 'agent'), E('agent', 'plan'), E('ctx', 'agent', { dashed: true }), E('plan', 'check'), E('check', 'ok'), E('ok', 'exec'), E('exec', 'robot'),
      E('robot', 'report'), E('report', 'you', { dashed: true }),
    ],
  },
  whycode: {
    caption: 'A camera frame to a 6-DoF pose',
    accent: VIOLET,
    data: CYAN,
    nodes: [
      N('frame', 'Camera frame', 1.7, 1.1, 'sensor', 'grey with SIMD'),
      N('bin', 'Binarise', 5.9, 1.1, 'box', '64 pixels a word'),
      N('rings', 'Find the rings', 10.1, 1.1, 'box', 'flood fill, shape checks', 3),
      N('pose', 'Pose from the conic', 10.1, 3.5, 'box', 'two mirror candidates', 3),
      N('id', 'Read the code', 5.9, 3.5, 'box', 'rotation-free ID'),
      N('pick', 'Pick the pose', 1.7, 3.5, 'box', 'the code edges vote'),
      N('track', 'Track', 1.7, 5.9, 'box', 'the ID holds'),
      N('tf', '/tf and poses', 5.9, 5.9, 'pill', 'for localisation', 3),
      N('cost', 'About 1.3 ms a frame', 10.1, 5.9, 'pill', 'one CPU core', 3),
    ],
    edges: [E('frame', 'bin'), E('bin', 'rings'), E('rings', 'pose'), E('pose', 'id'), E('id', 'pick'), E('pick', 'track'), E('track', 'tf'), E('tf', 'cost', { dashed: true })],
  },
  olive: {
    caption: 'Five sensors, one factor graph',
    accent: LIME,
    data: ORANGE,
    nodes: [
      N('lidar', 'LiDAR', 1.6, 0.75, 'sensor', 'scan-to-map', 2.6, 0.86),
      N('imu', 'IMU', 1.6, 2.1, 'sensor', 'preintegration', 2.6, 0.86),
      N('wheels', 'Wheel encoders', 1.6, 3.45, 'sensor', 'metric scale', 2.6, 0.86),
      N('tags', 'WhyCode tags', 1.6, 4.8, 'sensor', 'landmarks', 2.6, 0.86),
      N('vo', 'Monocular VO', 1.6, 6.15, 'sensor', undefined, 2.6, 0.86),
      N('graph', 'iSAM2 factor graph', 6.2, 3.45, 'model', 'GTSAM, one keyframe graph', 3.8, 1.4),
      N('loop', 'ICP loop closure', 6.2, 6.1, 'box', undefined, 3, 0.86),
      N('global', 'Global pose', 10.5, 1.6, 'pill', 'map to odom, may jump'),
      N('local', 'Local stream', 10.5, 3.9, 'pill', 'never jumps'),
      N('nav', 'Nav2', 10.5, 6.1, 'robot', 'drives on it', 2.6, 0.86),
    ],
    edges: [
      E('lidar', 'graph', { bend: 'h' }), E('imu', 'graph', { bend: 'h' }), E('wheels', 'graph'), E('tags', 'graph', { bend: 'h' }), E('vo', 'graph', { bend: 'h' }),
      E('loop', 'graph'), E('graph', 'global', { bend: 'h' }), E('graph', 'local', { bend: 'h' }), E('local', 'nav'),
    ],
  },
  'whycode-sim': {
    caption: 'Record once, score every detector',
    accent: CYAN,
    data: LIME,
    nodes: [
      N('cfg', 'scene.yaml', 1.6, 1, 'pill'),
      N('family', 'marker.family', 1.6, 3.2, 'pill', 'the only thing that changes', 2.9),
      N('sim', 'Isaac Sim warehouse', 5.9, 1, 'box', 'Nova Carter on a fixed loop', 3.6),
      N('bag', 'rosbag', 10.3, 1, 'store', 'camera, odometry, truth', 3),
      N('check', 'check_bag', 10.3, 3.4, 'box', 'retimed and validated', 3),
      N('replay', 'Five detectors', 5.9, 5.6, 'model', 'replayed on the same bag', 3.6),
      N('score', 'Scores', 1.6, 5.6, 'pill', 'range, pose, CPU'),
    ],
    edges: [E('cfg', 'sim'), E('family', 'sim', { dashed: true, bend: 'hv' }), E('sim', 'bag'), E('bag', 'check'), E('check', 'replay', { bend: 'vh' }), E('replay', 'score')],
  },
  'sepsis-atlas': {
    caption: 'Papers in, checkable evidence out',
    accent: ROSE,
    data: CYAN,
    nodes: [
      N('pdf', 'Clinical PDFs', 1.6, 1.1, 'pill'),
      N('chunk', 'Parent-child chunks', 5.7, 1.1, 'box', undefined, 3.2),
      N('index', 'ChromaDB', 10.1, 1.1, 'store', 'on the local machine', 3),
      N('schema', 'Pydantic schema', 1.6, 3.5, 'pill', undefined, 2.8),
      N('llm', 'LLM extraction', 5.7, 3.5, 'model', 'fields, not free text', 3.2),
      N('verify', 'Quote verification', 5.7, 5.9, 'box', 'traced to the source', 3.2),
      N('table', 'Evidence table', 10.1, 5.9, 'pill', 'with confidence', 3),
    ],
    edges: [E('pdf', 'chunk'), E('chunk', 'index'), E('index', 'llm', { bend: 'vh', label: 'retrieval' }), E('schema', 'llm'), E('llm', 'verify'), E('verify', 'table')],
  },
  agrobot: {
    caption: 'Find the boll, line up, pluck',
    accent: LIME,
    data: ORANGE,
    nodes: [
      N('depth', 'Depth camera', 1.6, 1, 'sensor'),
      N('slam', 'Cartographer', 5.4, 1, 'box', 'map and position'),
      N('nav', 'Nav2', 9.6, 1, 'box', 'row to row'),
      N('rgb', 'Camera stream', 1.6, 3.3, 'sensor'),
      N('yolo', 'YOLO', 5.4, 3.3, 'model', 'cotton bolls'),
      N('mission', 'Action servers', 9.6, 3.3, 'box', 'navigate, detect, pick', 3.2),
      N('esp', 'Two ESP32s', 6.2, 5.7, 'box', 'micro-ROS', 2.6),
      N('base', 'X-drive base', 2.2, 5.7, 'robot', 'omni wheels'),
      N('claw', 'Lift and claw', 10.2, 5.7, 'robot'),
    ],
    edges: [E('depth', 'slam'), E('slam', 'nav'), E('nav', 'mission'), E('rgb', 'yolo'), E('yolo', 'mission'), E('mission', 'esp', { bend: 'v' }), E('esp', 'base'), E('esp', 'claw')],
  },
  'abu-robocon': {
    caption: 'See the ball, line up, deliver',
    accent: ORANGE,
    data: AMBER,
    nodes: [
      N('cam', 'Camera', 1.6, 1.1, 'sensor'),
      N('yolo', 'YOLO', 5.6, 1.1, 'model', 'balls and silos'),
      N('nodes', 'ROS 2 nodes', 9.9, 1.1, 'box', 'pick the target', 3),
      N('line', 'LSA08', 1.6, 3.1, 'sensor', 'line following'),
      N('range', 'TF-Luna', 1.6, 4.7, 'sensor', 'range'),
      N('align', 'Alignment', 5.6, 3.9, 'box', 'square to the silo'),
      N('bridge', 'micro-ROS', 5.6, 6.1, 'box', 'to the controllers'),
      N('base', 'Mecanum base', 9.9, 6.1, 'robot', 'four wheels', 3),
    ],
    edges: [E('cam', 'yolo'), E('yolo', 'nodes'), E('line', 'align', { bend: 'h' }), E('range', 'align', { bend: 'h' }), E('nodes', 'align', { bend: 'vh' }), E('align', 'bridge'), E('bridge', 'base')],
  },
  'kiwi-drive': {
    caption: 'Three wheels, from encoder ticks to Nav2',
    accent: AMBER,
    data: CYAN,
    nodes: [
      N('enc', 'N20 encoders', 1.6, 0.9, 'sensor'),
      N('imu', 'IMU', 1.6, 2.5, 'sensor'),
      N('ekf', 'EKF', 5.4, 1.7, 'box', 'state estimate'),
      N('lidar', 'RPLidar', 1.6, 4.4, 'sensor'),
      N('slam', 'SLAM Toolbox', 5.4, 4.4, 'box', 'the map'),
      N('nav', 'Nav2', 9.6, 1.7, 'box'),
      N('ctrl', 'ros2_control', 9.6, 4.4, 'box', 'kiwi controller', 3),
      N('esp', 'ESP32', 5.4, 6.3, 'box', 'micro-ROS', 2.6, 0.9),
      N('wheels', 'Three omni wheels', 9.6, 6.3, 'robot', '120 degrees apart', 3, 0.9),
    ],
    edges: [
      E('enc', 'ekf', { bend: 'h' }), E('imu', 'ekf', { bend: 'h' }), E('ekf', 'nav'), E('lidar', 'slam'), E('slam', 'nav', { bend: 'h' }),
      E('nav', 'ctrl'), E('ctrl', 'esp', { bend: 'v' }), E('esp', 'wheels'),
    ],
  },
  vanguard: {
    caption: 'The camera overhead is the command post',
    accent: CYAN,
    data: ROSE,
    nodes: [
      N('cam', 'Overhead camera', 1.8, 1.1, 'sensor', 'the Watchtower', 2.9),
      N('cnn', 'CNN', 5.9, 1.1, 'model', 'five event classes'),
      N('order', 'Priority order', 10, 1.1, 'box', undefined, 3),
      N('aruco', 'ArUco tracking', 1.8, 3.5, 'box', 'where the robot is', 2.9),
      N('astar', 'Adaptive A*', 10, 3.5, 'box', 'avoids danger zones', 3),
      N('qgis', 'QGIS dashboard', 1.8, 5.9, 'pill', 'live position', 2.9),
      N('bot', 'ESP32 robot', 10, 5.9, 'robot', 'line following', 3),
    ],
    edges: [E('cam', 'cnn'), E('cnn', 'order'), E('cam', 'aruco'), E('order', 'astar'), E('aruco', 'qgis'), E('astar', 'bot'), E('bot', 'qgis', { dashed: true, label: 'telemetry' })],
  },
  'skynet-ros2': {
    caption: 'A Crazyflie that maps and then flies itself',
    accent: SKY,
    data: AMBER,
    nodes: [
      N('cf', 'Crazyflie 2.1', 2, 1.1, 'robot', 'Multi-ranger, AI-deck', 3.2),
      N('server', 'Server node', 6.1, 1.1, 'box', 'arm, take off, go to', 3),
      N('scan', 'Range scan', 10.2, 1.1, 'pill'),
      N('slam', 'SLAM Toolbox', 10.2, 3.5, 'box', 'builds the map'),
      N('nav', 'Nav2', 6.1, 3.5, 'box', 'on the saved map', 3),
      N('mux', 'Velocity mux', 2, 3.5, 'box', '/cmd_vel to take off, hover, land', 3.2),
      N('keys', 'Keyboard teleop', 2, 5.9, 'human', undefined, 3.2),
    ],
    edges: [
      E('cf', 'server'), E('server', 'scan'), E('scan', 'slam'), E('slam', 'nav'), E('nav', 'mux'), E('mux', 'cf'),
      E('keys', 'mux', { dashed: true }),
    ],
  },
  'drone-systems': {
    caption: 'Two drones, no GPS',
    accent: SKY,
    data: LIME,
    nodes: [
      N('decks', 'MultiRanger + Flow', 2, 1.1, 'sensor', 'indoor sensing', 3.2),
      N('slam', 'SLAM Toolbox', 6.1, 1.1, 'box', 'the map'),
      N('nav', 'Nav2', 10, 1.1, 'box', 'plans in corridors', 3),
      N('cf', 'Crazyflie', 10, 3.5, 'robot', 'flies it', 3),
      N('ros', 'ROS 2', 6.1, 3.5, 'pill', 'one stack for both'),
      N('cam', 'Tello camera', 2, 5.9, 'sensor', undefined, 3.2),
      N('cv', 'ArUco and YOLO', 6.1, 5.9, 'model', 'track and detect', 3),
      N('tello', 'Tello EDU', 10, 5.9, 'robot', 'keyboard, swarm', 3),
    ],
    edges: [E('decks', 'slam'), E('slam', 'nav'), E('nav', 'cf'), E('ros', 'slam', { dashed: true }), E('ros', 'cv', { dashed: true }), E('cam', 'cv'), E('cv', 'tello')],
  },
  'hex-game': {
    caption: 'Search a little, judge it well',
    accent: AMBER,
    data: VIOLET,
    nodes: [
      N('board', '11 x 11 board', 1.6, 1.1, 'pill'),
      N('order', 'Move ordering', 5.6, 1.1, 'box', 'killers, table move', 3),
      N('search', 'Alpha-beta, PVS', 9.9, 1.1, 'model', 'deepens for 5 s a move', 3.4),
      N('table', 'Transposition table', 5.6, 3.5, 'store', 'Zobrist hashing', 3.3),
      N('eval', 'Evaluation', 9.9, 3.5, 'box', 'connection, then resistance', 3.4),
      N('best', 'Best move so far', 9.9, 5.9, 'pill', undefined, 3.4),
      N('win', 'Won the final', 5.6, 5.9, 'robot', undefined, 3),
    ],
    edges: [E('board', 'order'), E('order', 'search'), E('table', 'order', { dashed: true }), E('search', 'eval'), E('eval', 'best'), E('best', 'win')],
  },
  'snake-bot': {
    caption: 'One decision every tick',
    accent: LIME,
    data: CYAN,
    nodes: [
      N('tick', 'Server tick', 1.6, 1.1, 'pill'),
      N('field', 'Fetch the field', 5.5, 1.1, 'box', 'over HTTP'),
      N('bfs', 'BFS paths', 9.9, 1.1, 'box', 'wrap-around grid', 3),
      N('flood', 'Flood fill', 9.9, 3.5, 'box', 'who reaches what first', 3),
      N('look', 'Survival lookahead', 5.5, 3.5, 'model', '20 moves deep', 3.2),
      N('rules', 'Priority rules', 5.5, 5.9, 'box', 'flee, cut, collect', 3.2),
      N('log', 'Decision log', 9.9, 5.9, 'store', undefined, 3),
      N('post', 'Post a direction', 1.6, 5.9, 'pill', 'and an item'),
    ],
    edges: [E('tick', 'field'), E('field', 'bfs'), E('bfs', 'flood'), E('flood', 'look'), E('look', 'rules'), E('rules', 'log', { dashed: true }), E('rules', 'post'), E('post', 'tick', { dashed: true, label: 'next tick' })],
  },
  'ros-docker-dev': {
    caption: 'Six ROS images, built the same way',
    accent: CYAN,
    data: AMBER,
    nodes: [
      N('base', 'nvidia/cuda + cuDNN', 2.4, 0.8, 'store', "the distro's Ubuntu", 3.8, 0.9),
      N('ros', 'ROS desktop', 2.4, 2.4, 'box', 'Noetic, Humble to Rolling', 3.8, 0.9),
      N('lists', 'Package lists', 2.4, 4, 'box', 'apt, pip, ROS: a line each', 3.8, 0.9),
      N('libs', 'Drop-in scripts', 2.4, 5.6, 'box', 'CV-CUDA, VPI, Simd', 3.8, 0.9),
      N('image', 'Dev image', 6.9, 5.6, 'pill', undefined, 2.4, 0.9),
      N('test', 'Test script', 6.9, 3.2, 'box', 'GPU, ROS, libraries', 2.8),
      N('ci', 'GitHub Actions', 10.4, 3.2, 'model', 'matrix of six', 2.8),
      N('hub', 'Docker Hub', 10.4, 0.9, 'store', undefined, 2.8),
    ],
    edges: [E('base', 'ros'), E('ros', 'lists'), E('lists', 'libs'), E('libs', 'image'), E('image', 'test'), E('test', 'ci'), E('ci', 'hub')],
  },
  'ros2-project-template': {
    caption: 'Compose runs it, the editor attaches',
    accent: CYAN,
    data: LIME,
    nodes: [
      N('env', '.env', 1.5, 1, 'pill', 'distro, image names'),
      N('compose', 'Docker Compose', 5.6, 1, 'box', 'the runtime, in one file', 3.2),
      N('box', 'ros-dev container', 10.1, 1, 'robot', 'GPU, X11, devices', 3),
      N('dc', 'devcontainer.json', 1.8, 3.3, 'pill', undefined, 3),
      N('code', 'VS Code attaches', 5.6, 3.3, 'box', 'and leaves it running', 3.2),
      N('repos', 'workspace.repos', 1.8, 5.7, 'pill', undefined, 3),
      N('vcs', 'vcstool import', 5.6, 5.7, 'box', 'into workspace/src', 3.2),
      N('build', 'colcon build', 10.1, 5.7, 'box', 'compile_commands.json', 3),
      N('lint', 'clangd, Ruff', 10.1, 3.4, 'pill', 'one config each', 3),
    ],
    edges: [
      E('env', 'compose'), E('compose', 'box'), E('dc', 'code'), E('code', 'box', { bend: 'h' }), E('repos', 'vcs'), E('vcs', 'build'), E('build', 'lint'),
    ],
  },
}

/** A project added without a diagram of its own still gets a panel: its name and its stack. */
export function fallbackFlow(title: string, stack: string[]): Flow {
  const items = stack.slice(0, 5)
  return {
    caption: title,
    accent: SKY,
    data: CYAN,
    nodes: [N('in', 'Inputs', 1.8, 3.5, 'sensor'), ...items.map((s, i) => N(`s${i}`, s.split(/[,(&]/)[0].trim().slice(0, 22), 6, 0.9 + (i * 5.2) / Math.max(1, items.length - 1), 'box', undefined, 3.6, 0.9)), N('out', 'Result', 10.4, 3.5, 'pill')],
    edges: [...items.map((_, i) => E('in', `s${i}`, { bend: 'h' })), ...items.map((_, i) => E(`s${i}`, 'out', { bend: 'h' }))],
  }
}
