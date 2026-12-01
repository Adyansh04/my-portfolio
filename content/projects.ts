// Content restructured 2026-09-11: a one-line gist and three scannable points carry the card,
// hard numbers are pulled out as metrics, and each challenge is split into what went wrong and
// what fixed it. The original prose is kept verbatim in `fullDescription` and `description`, so
// nothing was dropped, and no fact here is new.
import type { Project } from './types';

export const projects: Project[] = [
  {
    "id": 11,
    "title": "Grove-G1: Humanoid Autonomy Stack (Unitree G1)",
    "group": "stacks",
    "gist": "A Unitree G1 humanoid that keeps its own balance while it maps a building, finds things in it, and carries them where you ask.",
    "points": [
      "A learned 50 Hz policy walks and balances it; one hardware component owns all 29 motors",
      "Nav2 walks the real G1 on its own map; MoveIt plans both arms against a live LiDAR octomap",
      "canopy keeps what is in each room on the map; NervROS turns a request into a mission you approve"
    ],
    "pointLeads": [
      "Balance",
      "Move",
      "Understand"
    ],
    "metrics": [
      {
        "value": "29",
        "label": "motors under one component"
      },
      {
        "value": "50 Hz",
        "label": "learned balance"
      },
      {
        "value": "14",
        "label": "arm joints left to MoveIt"
      }
    ],
    "description": "An autonomy stack for the Unitree G1 humanoid, built on ROS 2 Jazzy and developed simulation-first against unitree_mujoco. The robot maps a building with SLAM Toolbox, localizes against the saved map, and drives itself to a goal under Nav2, while a learned locomotion policy walks and balances it, with one hardware component owning all 29 body motors. MoveIt plans for either arm or both against a live LiDAR octomap, and a BehaviorTree.CPP mission picks a ball up at a bench, carries it across the building and drops it into a box. Two companion projects complete it: canopy, the world model, explores until its cameras have seen every room, and NervROS turns what you ask into missions you approve. The same code runs on the real G1.",
    "venue": "Personal Project",
    "year": "2026",
    "award": null,
    "tags": [
      "ROS2 Jazzy",
      "Nav2",
      "MoveIt2",
      "SLAM Toolbox",
      "BehaviorTree.CPP",
      "GR00T N1.7"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/grove-g1",
      "demo": "#"
    },
    "details": {
      "approach": [
        "Simulation-first in unitree_mujoco, which speaks the real robot's DDS channels, so hardware is a change of DDS domain and network interface",
        "A ros2_control hardware interface is the only writer on rt/lowcmd: all 29 body motors at 200 Hz",
        "A learned locomotion policy at 50 Hz claims the legs and waist, and takes Nav2's /cmd_vel directly",
        "The 14 arm joints stay on a JointTrajectoryController, so MoveIt executes while the policy balances",
        "SLAM Toolbox maps, AMCL localizes, and FAST-LIO2 on the Mid360 LiDAR provides odometry",
        "Objects are named in plain text, segmented in the head camera and placed in 3D with the aligned depth image",
        "A BehaviorTree.CPP mission sequences navigate, approach, pick, carry and place; NervROS writes such missions from a request and its executor runs them with the same skills"
      ],
      "steps": [
        "Sim first",
        "One writer",
        "Learned walking",
        "Arms for MoveIt",
        "Map and localize",
        "See objects",
        "Run missions"
      ],
      "challenges": [
        {
          "title": "Nav2 stops short of the arm's reach",
          "problem": "Nav2 parks anywhere within 0.5 m of a goal, a wider spread than the band the arm can reach from.",
          "fix": "Closed-loop last half metre",
          "solution": "A base-approach skill walks the last half metre under closed-loop control against the measured object rather than the map, and the mission tree runs it after navigation, never alongside it."
        },
        {
          "title": "No controller underneath to catch a fall",
          "problem": "Commanding rt/lowcmd means owning balance, and any joint no controller claims is left unpowered.",
          "fix": "One writer, explicit ownership",
          "solution": "Exactly one writer on the channel, with control-mode ownership made explicit through ros2_control: the policy claims the 12 leg joints and the waist, and the arms stay free for MoveIt."
        },
        {
          "title": "A learned policy behind a safety gate",
          "problem": "A vision-language-action policy proposes joint targets with no idea what is in the way.",
          "fix": "Every chunk checked first",
          "solution": "Every action chunk is checked against MoveIt's live planning scene and refused before the arm moves. The pipeline works end to end, but the pretrained policy does not grasp yet: that needs demonstrations recorded on this robot."
        }
      ],
      "fullDescription": "Grove-G1 is an autonomy stack for the Unitree G1 humanoid on ROS 2 Jazzy, developed simulation-first against unitree_mujoco. Because the simulator speaks the same DDS channels as the real robot, the hardware interface, the navigation stack and the control-authority logic carry over without code changes: moving to the physical G1 is a domain-ID and interface change, not a rewrite. Balance is the stack's own job. MotionSwitcherClient releases the onboard mode, a ros2_control hardware interface becomes the only writer on rt/lowcmd for all 29 body motors at 200 Hz, and a learned locomotion policy running at 50 Hz inside a ros2_control controller claims the 12 leg joints plus waist roll and pitch. The 14 arm joints stay on an ordinary JointTrajectoryController, so MoveIt executes while the policy keeps the robot up. MoveIt plans for either arm or both together, collision-checked against a live octomap built from the LiDAR, and each hand is its own planning group with named postures: the Inspire RH56DFQ by default, or the Dex3-1. SLAM Toolbox maps the facility, AMCL localizes against the saved map, and Nav2 drives to goals, its /cmd_vel consumed directly by the policy. Odometry comes from FAST-LIO2 on the Mid360 LiDAR. Pick and place are served as actions, and a BehaviorTree.CPP tree, editable in Groot2, sequences them with navigation into a mission that drives to a bench, closes the last half metre on the measured object, picks a ball, carries it across the building and drops it into a box. Objects are named in plain text, segmented in the head camera and placed in 3D with the aligned depth image. canopy, the world model, explores a building until its cameras have seen every room and keeps the rooms, the objects in them and the camera coverage on the SLAM map, so missions name their targets instead of carrying coordinates. NervROS looks through the cameras, asks canopy where things are, and turns what you ask into missions you approve; its executor checks and runs them with the same skills as the hand-written trees. On top of that, a vision-language-action policy proposes joint targets and every chunk is checked against the planning scene before it runs. The pipeline works end to end, but the pretrained policy does not grasp yet: that needs demonstrations recorded on this robot. On the real G1, slam_toolbox maps the lab on FAST-LIO odometry, Nav2 walks the robot to goals on that map, and MoveIt moves both arms.",
      "techStack": [
        "ROS 2 Jazzy, C++20 & ros2_control",
        "unitree_mujoco & unitree_sdk2 (DDS)",
        "Nav2, SLAM Toolbox & AMCL",
        "MoveIt 2 with a LiDAR octomap",
        "BehaviorTree.CPP & Groot2",
        "FAST-LIO2 on the Livox Mid360",
        "canopy world model & NervROS agent",
        "GR00T N1.7 behind a planning-scene gate"
      ],
      "mediaFolder": "grove-g1",
      "spine": [
        "You ask",
        "NervROS",
        "Mission tree",
        "Nav2 + MoveIt",
        "Walking policy",
        "Unitree G1"
      ]
    }
  },
  {
    "id": 12,
    "title": "SightHound: Site Safety Patrol (Unitree B2)",
    "group": "stacks",
    "gist": "A Unitree B2 that patrols a construction site, inspects every ladder and writes the safety protocol with photo evidence.",
    "points": [
      "One request and one approval, then it finds and inspects every ladder on its own",
      "SAM 3.1 masks from every camera feed canopy's map; fixed rules decide each verdict",
      "Full patrol in Isaac Sim; mapping, Nav2 and SAM 3.1 run on the real B2"
    ],
    "pointLeads": [
      "Autonomy",
      "Perception",
      "Sim and real"
    ],
    "metrics": [
      {
        "value": "97%",
        "label": "ladders found within 4 m (sim)"
      },
      {
        "value": "17",
        "label": "checklist items per ladder"
      },
      {
        "value": "1",
        "label": "approval per patrol"
      }
    ],
    "description": "SightHound turns a Unitree B2 quadruped into a site safety inspector, and was the overall winner of the CTRL Construction Robotics Hackathon 2026 in Aachen, built for nesseler's Site Safety Patrol challenge. The operator asks once and approves the plan once. The robot then maps the site, finds every ladder, walks round each one, tilts its body to look up and down, reads the inspection label and hands every photo to a review that decides PASS, FAIL or NEEDS_REVIEW by fixed rules. The result is a digital safety protocol with photo evidence, and anything uncertain ends NEEDS_REVIEW, never PASS.",
    "venue": "CTRL Construction Robotics Hackathon",
    "year": "2026",
    "award": "Overall Winner",
    "tags": [
      "ROS2 Jazzy",
      "Nav2",
      "SAM 3.1",
      "Isaac Sim",
      "canopy",
      "NervROS"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/SightHound",
      "demo": "https://sighthound-nesseler.vercel.app/"
    },
    "details": {
      "approach": [
        "Only a robot adapter commands motion, behind speed caps, a 0.25 s watchdog and a latched stop",
        "FAST-LIO2 and slam_toolbox localize the B2; Nav2 walks it, with fallen ladders as keep-out zones",
        "canopy explores frontiers, then camera coverage; SAM 3.1 segments ladders and 30 site objects in every camera",
        "Per ladder: a 3D fit, a stance, then stations where the robot looks level, up and down",
        "Vision models answer the DGUV 208-016 checklist on two disjoint photo sets, and fixed rules decide",
        "NervROS turns one typed request into a mission of BehaviorTree.CPP skills, run after one approval"
      ],
      "steps": [
        "Safety gate",
        "Localize and walk",
        "Map the site",
        "Inspect each ladder",
        "Review by rules",
        "One request"
      ],
      "challenges": [
        {
          "title": "No unsafe ladder may be marked safe",
          "problem": "No unsafe ladder may ever be marked safe, yet the checklist is answered by vision models looking at photos.",
          "fix": "Two photo sets, fixed rules",
          "solution": "Vision models answer the checklist on two disjoint photo sets per height band, a second model confirms before any PASS, and fixed rules decide: anything uncertain, missing or unreadable ends NEEDS_REVIEW."
        },
        {
          "title": "A fallen ladder is below the costmap's height band",
          "problem": "Nav2 marks obstacles only 0.15 to 1.0 m above the floor, and a ladder lying flat is about 0.1 m high.",
          "fix": "Keep-out zones, depth floor fit",
          "solution": "Every ladder not known to stand becomes a keep-out zone in both costmaps and the collision monitor, and a floor fit on the depth camera marks the low obstacles the lidar misses."
        },
        {
          "title": "Arriving 12 to 29 degrees off the ladder",
          "problem": "Walked there with Nav2, the robot stops within 0.35 m of the spot but 12 to 29 degrees off its heading, because the goal check passes while it is still turning.",
          "fix": "Turn in place to face it",
          "solution": "Once the robot stands still it turns in place to face the ladder by the bearing error, and only then takes its look-up and look-down postures."
        }
      ],
      "fullDescription": "SightHound was built at the CTRL Construction Robotics Hackathon 2026 in Aachen for nesseler's Challenge 2, Site Safety Patrol, and was the overall winner. It turns a Unitree B2 quadruped into a site safety inspector on ROS 2 Jazzy. The operator types one request and approves one plan; the NervROS agent turns it into a mission of the robot's behaviour-tree skills, and the robot runs it on its own. Only the robot adapter commands motion, behind speed caps, a watchdog that stops the robot 0.25 s after commands stop, and a latched stop.\n\ncanopy explores frontiers and then camera-coverage viewpoints while SAM 3.1 segments ladders and 30 site objects in every camera view. Each ladder gets a footprint, height and stance (standing or fallen) fitted from masked depth and lidar, and is matched by shape against a library of the venue's ladders that the team reconstructed in Blender. The robot then walks to free, reachable stations round the ladder, takes level, look-up and look-down views, saves the sharpest frame of every camera and reads the label. A side it cannot reach is recorded with its reason.\n\nThe review follows a checklist after DGUV Information 208-016 with 17 items, 12 of them mandatory. Vision models answer each item on two disjoint photo sets per height band, and a second model confirms before any PASS. Fixed rules decide: FAIL when two answers agree on a defect, PASS only when every mandatory item is seen and confirmed safe with high confidence, and NEEDS_REVIEW otherwise. A review is capped at 30 model calls and 0.50 USD per ladder, every call is logged so a run replays offline, and the protocol exports in nesseler's inspection form in German and English.\n\nThe same code drives Isaac Sim 6.2 and the robot: a simulated B2 with a learned gait sits behind the robot's own Unitree DDS interface, so only the adapter's backend differs. The full loop runs in simulation, where SAM 3.1 found 97% of the ladders seen whole within 4 m on 951 frames with true masks. On the real B2 the adapter, FAST-LIO2 and slam_toolbox mapping, Nav2 goals at 0.2 m/s and SAM 3.1 on the front camera run today. canopy and NervROS are separate robot-neutral projects, used here as submodules.",
      "techStack": [
        "ROS 2 Jazzy, C++20 & Cyclone DDS",
        "Unitree B2 sport API behind one robot adapter",
        "FAST-LIO2, slam_toolbox & Nav2",
        "SAM 3.1 on TensorRT",
        "canopy world model & NervROS agent (Rust)",
        "BehaviorTree.CPP v4 patrol trees",
        "Isaac Sim 6.2 with a learned B2 gait"
      ],
      "mediaFolder": "sighthound",
      "spine": [
        "One request",
        "NervROS",
        "Patrol tree",
        "Unitree B2",
        "SAM 3.1",
        "Checklist review",
        "Protocol"
      ]
    }
  },
  {
    "id": 1,
    "title": "Go2 Autonomous Inspection (Unitree Go2)",
    "group": "stacks",
    "gist": "A quadruped that maps a building it has never seen, then inspects it on plain-English command.",
    "points": [
      "Maps, splits into rooms and sweeps each one, with no waypoints given to it",
      "Open-vocabulary detections projected into the map and de-duplicated",
      "Claude drives the whole mission through 14 MCP tools"
    ],
    "pointLeads": [
      "Autonomy",
      "Perception",
      "Control"
    ],
    "metrics": [
      {
        "value": "14",
        "label": "MCP tools"
      },
      {
        "value": "0",
        "label": "hard-coded waypoints"
      },
      {
        "value": "360°",
        "label": "inspection spin"
      }
    ],
    "description": "A simulation-first ROS2 stack that lets a Unitree Go2 quadruped autonomously inspect an unknown facility — driven end-to-end by plain-English commands. The robot maps the area on its own, splits it into rooms (\"zones\"), then walks each zone and reports what it sees using an open-vocabulary camera detector, all triggered through an MCP server bridged to Claude.",
    "venue": "Europe Embodied Hackathon",
    "year": "2026",
    "award": null,
    "tags": [
      "ROS2 Jazzy",
      "RTAB-Map SLAM",
      "Nav2",
      "YOLOE",
      "MCP / Claude"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/go2-ros2-inspection",
      "demo": "#"
    },
    "details": {
      "approach": [
        "A C++ frontier explorer picks goals by information gain, with blacklisting and recovery",
        "RTAB-Map fuses 4D LiDAR with odometry into a teleport-proof map→odom transform",
        "A watershed segmenter turns the saved map into labelled, navigable rooms",
        "Per zone: drive in with Nav2, spin 360° while YOLOE runs, project every hit into the map",
        "Nodes mirror the real Go2 topic contract, so the same code runs on hardware"
      ],
      "steps": [
        "Explore",
        "Build the map",
        "Split into zones",
        "Inspect each zone",
        "Same code on hardware"
      ],
      "challenges": [
        {
          "title": "Natural-language mission control",
          "problem": "Plain-English requests are ambiguous, and a robot has to behave deterministically anyway.",
          "fix": "14 tools, normalised zones",
          "solution": "A FastMCP server maps 14 mission tools onto a thin ROS2 service layer, normalises zone references (\"room 3\" / \"zone 3\" / \"3\" → zone_3), and runs heavy work in isolated subprocesses so the bridge never fights rclpy threading."
        },
        {
          "title": "Map-grounded open-vocabulary localisation",
          "problem": "A spinning camera produces noisy 2D detections, not an object list.",
          "fix": "Project, validate, de-duplicate",
          "solution": "Each detection is projected into the map frame through the depth camera, validated against the occupancy grid to reject phantoms in free space, and de-duplicated by class and world position."
        },
        {
          "title": "Autonomy with no hard-coded poses",
          "problem": "The facility has never been seen before and no waypoints exist.",
          "fix": "Frontiers plus zone anchors",
          "solution": "Information-gain frontier exploration with stuck-detection, blacklisting and TTL recovery, paired with a zone segmenter that gives every room a guaranteed-open navigation point."
        }
      ],
      "fullDescription": "Built on ROS2 Jazzy and Gazebo Harmonic, the stack runs the full mapping → segmentation → inspection → report pipeline with zero hard-coded waypoints. A C++ frontier_explorer selects goals by information gain (not nearest-frontier) with a blacklist/recovery state machine, while RTAB-Map fuses a 4D L1 LiDAR with odometry into a teleport-proof map→odom transform and a 2D grid. Saved maps are turned into labelled, navigable rooms by a watershed-based zone segmenter (obstacle-island fill + distance-transform room cores + door-aware separation). For each zone the robot samples safe interior viewpoints, drives there with Nav2, performs a slow in-place 360° spin while a YOLOE open-vocabulary detector runs continuously, projects every detection into the map frame via the depth camera, de-duplicates by class and world position, crops each unique object, and emits per-zone and facility-wide reports. A FastMCP server exposes the entire mission as 14 natural-language tools, so commands like \"explore the area\", \"what zones did you find?\", \"inspect zone 1\", and \"give me the report\" are translated by Claude into ROS service calls. Because every node mirrors the real-Go2 topic contract, the same code ports unchanged from simulation to hardware.",
      "techStack": [
        "ROS2 Jazzy & Gazebo Harmonic",
        "RTAB-Map LiDAR Graph-SLAM",
        "Nav2 & Frontier Exploration (C++)",
        "YOLOE Open-Vocabulary Vision",
        "FastMCP + Claude (MCP)",
        "CHAMP Quadruped Gait"
      ],
      "mediaFolder": "go2-inspection",
      "spine": [
        "4D LiDAR",
        "RTAB-Map",
        "Frontier explorer",
        "Watershed zones",
        "YOLOE sweep",
        "Zone report"
      ]
    }
  },
  {
    "id": 13,
    "title": "piper-stack: Sim-to-Real Manipulation Stack (AgileX Piper)",
    "group": "stacks",
    "gist": "A ROS 2 stack for the AgileX Piper arm with one code path for mock, Isaac Sim and the real arm.",
    "points": [
      "A C++ ros2_control driver over CAN is the only part that sends motor commands",
      "SAM 3.1 and GraspGenX pick objects named in text; behaviour trees sequence the missions",
      "An Isaac Lab reach policy runs as an ONNX controller inside the 200 Hz loop"
    ],
    "pointLeads": [
      "Control",
      "Skills",
      "Learning"
    ],
    "metrics": [
      {
        "value": "200 Hz",
        "label": "control loop"
      },
      {
        "value": "~3 cm",
        "label": "reach policy error (sim)"
      },
      {
        "value": "22 min",
        "label": "to train 2048 arms"
      }
    ],
    "description": "A ROS 2 Lyrical stack for the AgileX Piper arm with a Percipio GM461-E1 wrist camera, in early development. A C++ ros2_control driver talks to the arm over CAN, Isaac Sim 6.2 stands in for it in simulation, and Isaac Lab 3.0 trains a reach policy that runs inside the control loop. On top, SAM 3.1 and GraspGenX find and grasp objects named in plain text, and BehaviorTree.CPP missions sequence pick and place. The mock arm, the simulator and the real arm share one code path, and everything runs in Docker.",
    "venue": "Personal Project",
    "year": "2026",
    "award": null,
    "tags": [
      "ros2_control",
      "MoveIt2",
      "Isaac Sim",
      "Isaac Lab",
      "BehaviorTree.CPP",
      "LeRobot"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/piper-stack",
      "demo": "#"
    },
    "details": {
      "approach": [
        "piper_driver speaks the Piper's CAN protocol V2 over SocketCAN, without ROS, tested against a fake arm",
        "A ros2_control system wraps it; one launch argument swaps in a mock arm or Isaac Sim",
        "Isaac Sim 6.2 closes the loop at 200 Hz and renders the wrist camera on the real driver's topics",
        "SAM 3.1 segments a text prompt; GraspGenX proposes grasps that the skills rank and check with IK",
        "MoveIt 2 plans with Pilz and OMPL; BehaviorTree.CPP trees retry a failed pick and return to ready",
        "Isaac Lab 3.0 trains a reach policy with the controller's own motion law, exported to ONNX"
      ],
      "steps": [
        "CAN driver",
        "One interface",
        "Simulate",
        "Find and grasp",
        "Plan and sequence",
        "Train a policy"
      ],
      "challenges": [
        {
          "title": "Models that need a different Python",
          "problem": "GraspGenX needs a torch and LeRobot a numpy that have no wheels for the Python 3.14 of ROS 2 Lyrical.",
          "fix": "Own environments over ZMQ",
          "solution": "Each runs in its own Python 3.12 environment behind a ZMQ link, and a C++ node puts it on the ROS graph. The grasp protocol is raw arrays with a binary header, so nothing is unpickled."
        },
        {
          "title": "A policy only works with the values it trained on",
          "problem": "A reach policy works only with the action scale, motion caps and rate it was trained with, so the trainer and the controller must never disagree.",
          "fix": "Trainer reads the controller's values",
          "solution": "The Isaac Lab task reads those values from the policy controller's own parameters and trains with the same ramped motion law, so the exported ONNX runs unchanged at 50 Hz inside the 200 Hz loop."
        },
        {
          "title": "A wrist that only points down near the table",
          "problem": "The skills grasp with the gripper pointing down, which the Piper's wrist (joint 5 within 70 deg) reaches only low over the table.",
          "fix": "Short reach, stated failures",
          "solution": "Places stay within 0.33 m of the base with 6 cm approaches, and a target farther out fails with a stated reason: no reachable grasp, or no free spot within reach."
        }
      ],
      "fullDescription": "piper-stack is a ROS 2 Lyrical stack for the AgileX Piper arm with a Percipio GM461-E1 wrist camera. It is in early development and everything runs in Docker. Each layer only calls the one below through ROS interfaces. piper_driver speaks the arm's CAN protocol V2 over SocketCAN with no ROS in it. A ros2_control hardware system wraps it and is the only part that sends motor commands, under a 200 Hz control loop. Above that sit MoveIt 2 with pick_ik, OMPL, Pilz and Servo, the perception services, the skills as actions, and BehaviorTree.CPP missions that Groot2 edits and watches.\n\nOne code path serves three systems: the bringup's hardware argument picks a mock arm, Isaac Sim's joint topics or the real arm over CAN, and nothing else changes. Isaac Sim 6.2 closes the loop in its physics callback at 200 Hz and renders the wrist camera on the topics and frames of the real camera's driver, so perception and the skills see no difference. In shadow mode the simulator follows the real arm as a digital twin. The real arm starts read-only, and any motion there needs the operator at the arm.\n\nFor a pick, the skills ask SAM 3.1 for a text prompt such as \"red cube\", turn the best mask into the object's points from the depth image, and ask GraspGenX for grasps, which they rank and check with inverse kinematics. The tree retries a failed step and returns the arm to ready. Separately, an Isaac Lab 3.0 reach task trains on the simulator's own arm: 2048 arms for 1000 iterations take 22 minutes on an RTX 5090, and the exported policy brings the tool within about 3 cm of its targets in Isaac Sim, with orientation still about 40 degrees off. A LeRobot bridge records datasets while an operator jogs the arm; no LeRobot policy has been trained on it yet.",
      "techStack": [
        "ROS 2 Lyrical, C++ & ros2_control",
        "SocketCAN driver (Piper protocol V2)",
        "MoveIt 2 with pick_ik, Pilz & Servo",
        "Isaac Sim 6.2 & Isaac Lab 3.0",
        "SAM 3.1 on TensorRT & GraspGenX",
        "BehaviorTree.CPP 4 & Groot2",
        "LeRobot over a ZMQ bridge"
      ],
      "mediaFolder": "piper-stack",
      "spine": [
        "Named in text",
        "SAM 3.1",
        "GraspGenX",
        "Skill trees",
        "MoveIt 2",
        "ros2_control",
        "AgileX Piper"
      ]
    }
  },
  {
    "id": 2,
    "title": "AI+Robotics Hackathon 2025 (RWTH Aachen)",
    "group": "stacks",
    "gist": "Pick-and-place in clutter, built in a hackathon, with nothing mapped in advance.",
    "points": [
      "Depth camera builds a live 3D scene mesh with NvBlox",
      "FoundationPose estimates 6D pose zero-shot, without per-object training",
      "Target subtracted from the TSDF so the planner stops refusing the grasp"
    ],
    "pointLeads": [
      "Scene",
      "Pose",
      "Planning"
    ],
    "metrics": [
      {
        "value": "6D",
        "label": "zero-shot pose"
      },
      {
        "value": "0",
        "label": "pre-mapping"
      }
    ],
    "description": "Developed under intense hackathon constraints at RWTH Aachen, this project secured the Best Technical Implementation prize by bridging advanced spatial computer vision with real-time robotic manipulation. The core engineering objective was to enable a robotic manipulator to execute reliable pick-and-place tasks within a cluttered, unpredictable workspace without pre-mapping the environment.",
    "venue": "RWTH Aachen",
    "year": "2025",
    "award": "Best Technical Implementation",
    "tags": [
      "Isaac Sim",
      "MoveIt2",
      "NvBlox",
      "FoundationPose"
    ],
    "links": {
      "github": "#",
      "demo": "#"
    },
    "details": {
      "approach": [
        "A depth camera generates a dense real-time 3D scene mesh with NvBlox",
        "NVIDIA FoundationPose estimates 6D pose and 3D bounding boxes for the target",
        "The target's spatial data is subtracted from the environmental TSDF grid",
        "The clean background mesh goes straight into the MoveIt planning scene",
        "The whole loop was validated in Isaac Sim before deployment"
      ],
      "steps": [
        "Mesh the scene",
        "Find the target",
        "Cut it out",
        "Plan around the rest",
        "Sim first"
      ],
      "challenges": [
        {
          "title": "Dynamic obstacle isolation",
          "problem": "The target object registered as a collision asset, so the planner aborted the grasp.",
          "fix": "Subtract the target mesh",
          "solution": "Programmatic background mesh subtraction removes the target from the environment grid before the scene is published."
        },
        {
          "title": "Robust 6D pose under bad conditions",
          "problem": "Illumination varies and objects occlude each other.",
          "fix": "Zero-shot pose model",
          "solution": "A zero-shot model architecture maps tight 3D coordinates without any localised model training."
        },
        {
          "title": "Perception-to-planning latency",
          "problem": "High-bandwidth volumetric meshing outran the planner and caused timeouts on sudden scene changes.",
          "fix": "Mesh in step with planning",
          "solution": "Mesh generation now runs in step with the active MoveIt planning scene, and the data transformation path was optimised to stop the timeouts."
        }
      ],
      "fullDescription": "The architecture relies on an integrated ROS2 pipeline. First, a depth camera generates a dense, real-time 3D scene mesh using NvBlox. Concurrently, NVIDIA FoundationPose estimates the 6D pose and generates 3D bounding boxes for target objects. To prevent the robot from classifying the target object itself as a collision obstacle, the system dynamically subtracts the target object's spatial data from the environmental TSDF grid before publishing the clean background mesh directly into the MoveIt planning scene for immediate path generation. The complete loop was fully validated in high-fidelity NVIDIA Isaac Sim before deployment.",
      "techStack": [
        "Isaac Sim",
        "MoveIt2",
        "NvBlox",
        "FoundationPose",
        "ROS2 Humble"
      ],
      "mediaFolder": "ai-robotics",
      "spine": [
        "Depth camera",
        "NvBlox",
        "FoundationPose",
        "Subtract target",
        "MoveIt 2",
        "Pick and place"
      ]
    }
  },
  {
    "id": 14,
    "title": "canopy: Semantic World Model for ROS 2 Robots",
    "group": "perception",
    "gist": "A world model on the SLAM map: rooms, objects and camera coverage, so missions name targets instead of coordinates.",
    "points": [
      "Keeps rooms, doorways, objects and camera coverage on top of the SLAM map",
      "Explores in two passes: frontiers first, then wherever the cameras have seen least",
      "Simulated six-room flat: all 6 rooms and 87-93% of objects found with SAM 3.1"
    ],
    "pointLeads": [
      "Model",
      "Exploration",
      "Result"
    ],
    "metrics": [
      {
        "value": "6 of 6",
        "label": "rooms found"
      },
      {
        "value": "87-93%",
        "label": "objects found with SAM 3.1"
      },
      {
        "value": "96-99%",
        "label": "walls seen by cameras"
      }
    ],
    "description": "A semantic world model for ROS 2 robots that explore buildings. On top of the SLAM map it keeps the rooms and the doorways between them, the objects in each room found by an open-vocabulary detector, and how much of every room the robot's cameras have actually seen. It plans where to stand and look next, and answers \"where is the dustbin\" and \"how do I get there\", so missions name targets instead of carrying coordinates. It maps for the Unitree G1 humanoid of grove-g1 and the Unitree B2 quadruped of SightHound.",
    "venue": "Personal Project",
    "year": "2026",
    "award": null,
    "tags": [
      "ROS2 Jazzy",
      "C++",
      "SAM 3.1",
      "YOLOE",
      "SigLIP 2",
      "Semantic Mapping"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/canopy",
      "demo": "#"
    },
    "details": {
      "approach": [
        "Rooms are cut where free space narrows to a doorway, on a walls-only map with furniture removed",
        "Coverage credits floor, wall faces and table tops per depth pixel, only from frames taken standing still",
        "A frontier pass closes the LiDAR map; a camera pass then chases the most unseen area per second",
        "Detector masks lifted with depth become voxel objects; two sightings confirm one, and repeated misses remove it",
        "Models run off the robot: SAM 3.1 or YOLOE-26 masks, SigLIP 2 embeddings, Gemini or Qwen names",
        "Asked for an object, it returns a reachable pose facing it, ready for Nav2's NavigateToPose"
      ],
      "steps": [
        "Find the rooms",
        "Count what was seen",
        "Explore twice",
        "Confirm objects",
        "Models off-board",
        "Answer queries"
      ],
      "challenges": [
        {
          "title": "A detector slower than the robot",
          "problem": "SAM 3.1 on a small GPU answers slower than the robot moves, so a mask can arrive seconds after its frame.",
          "fix": "Pair masks with their frames",
          "solution": "The detector queues the world model's keyframes, one per view from a still base, and each mask is paired with the depth and pose of the frame it was cut from rather than the newest one."
        },
        {
          "title": "Objects that are not there",
          "problem": "Detectors report things that are not in the flat (3 to 5 with SAM 3.1, 22 with YOLOE-26 on the same day), and crops of unlike things still look alike to an image embedder.",
          "fix": "Two sightings to confirm",
          "solution": "An object is confirmed only by a second sighting, an embedding joins two detections only when close, and a clean-up pass and the map editor take out what remains."
        },
        {
          "title": "SLAM redraws the map underneath",
          "problem": "After a loop closure SLAM can redraw a wall a cell or two away, and a localiser drifts by decimetres.",
          "fix": "Coverage and ids carry over",
          "solution": "A redrawn wall keeps the coverage the old one had been credited with, rooms keep their ids when the map is redrawn, and objects join by overlap plus label or embedding."
        }
      ],
      "fullDescription": "canopy is a world model for ROS 2 robots that explore buildings, built for ROS 2 Jazzy in C++20. On top of the SLAM map it keeps the rooms and the doorways between them, the objects in each room, and how much of every room the cameras have actually seen. The core is plain C++ with no ROS in it, so each part is unit tested on its own. Rooms are cut where the free space narrows to a doorway, on a walls-only version of the map with the furniture taken out. Only frames taken while the robot stands still count toward coverage.\n\nExploration runs in two passes and a tidy-up. The frontier pass walks to the edges of the known map until the LiDAR map is closed. The camera pass samples spots the robot can stand on, predicts what each heading would show, and goes where the most still-unseen area per second of walking, turning and waiting is. A last pass looks into the unknown pockets left inside the building. What no standing spot can see is written off and reported per room rather than chased. Objects come from detector masks lifted with depth into voxels and are confirmed by a second sighting.\n\nThe models run off the robot and the ROS messages never name one: SAM 3.1 in TensorRT or YOLOE-26 for masks, SigLIP 2 for embeddings, and Gemini or a local Qwen model for names and room types. On a simulated Unitree G1 exploring a six-room flat from no map, the SAM 3.1 configuration found all six rooms, saw 96-99% of the walls and found 87-93% of the objects in 31-33 minutes. A web map editor lets a person relabel, merge, split, move or add objects afterwards. canopy maps for the Unitree G1 of grove-g1 and the Unitree B2 of SightHound, with nothing robot-specific in it.",
      "techStack": [
        "ROS 2 Jazzy & C++20",
        "SAM 3.1 (TensorRT) or YOLOE-26 masks",
        "SigLIP 2 embeddings",
        "Gemini or a local Qwen describer",
        "ZMQ model servers on the host GPU",
        "Web map editor (Python)"
      ],
      "mediaFolder": "canopy",
      "spine": [
        "SLAM map",
        "RGB-D keyframes",
        "SAM 3.1 / YOLOE",
        "SigLIP 2",
        "World model",
        "Approach pose"
      ]
    }
  },
  {
    "id": 15,
    "title": "NervROS: Language-to-Mission Agent for ROS 2 Robots",
    "group": "perception",
    "gist": "Talk to a ROS 2 robot: a Rust agent that turns requests into behaviour-tree missions you approve before anything moves.",
    "points": [
      "Plans with the robot's own skills, compiles a behaviour tree and waits for approval",
      "Works Nav2 and MoveIt from chat: zones, the collision monitor, reach checks and arm previews",
      "One profile file fits it to a robot, and a local model answers by default"
    ],
    "pointLeads": [
      "Missions",
      "Tools",
      "Portability"
    ],
    "metrics": [
      {
        "value": "42 of 44",
        "label": "sim eval trials passed"
      },
      {
        "value": "1",
        "label": "profile file per robot"
      },
      {
        "value": "2 s",
        "label": "watchdog on lost motions"
      }
    ],
    "description": "Talk to your ROS 2 robot. NervROS is a Rust agent that looks through the robot's cameras, keeps track of its world, works its Nav2 and MoveIt from chat, and turns what you ask into behaviour-tree missions you check and approve before anything moves. It fits any ROS 2 robot through one profile file and answers with a local model by default. It runs on the Unitree G1 humanoid of grove-g1 and on the Unitree B2 quadruped of SightHound, and is in early development.",
    "venue": "Personal Project",
    "year": "2026",
    "award": null,
    "tags": [
      "Rust",
      "LLM Agent",
      "VLM",
      "Nav2",
      "MoveIt2",
      "BehaviorTree.CPP"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/nervros",
      "demo": "#"
    },
    "details": {
      "approach": [
        "You ask in an app or a terminal; the agent uses the cameras, the world model and ROS",
        "Anything that moves the robot is a mission: the robot's own skills, compiled to a behaviour tree",
        "The robot's executor validates the tree, the plan is checked against your words, and you approve it",
        "The executor runs it and reports each step; standard Nav2 and MoveIt motions it lacks, NervROS runs itself",
        "One TOML profile names the robot's topics, services, cameras, skills and limits; nothing in the core is robot-specific",
        "Each model role has a fallback chain across llama.cpp, Gemini, OpenRouter and Claude, under quotas and a budget"
      ],
      "steps": [
        "Ask",
        "Plan a mission",
        "Check and approve",
        "Execute",
        "One profile per robot",
        "Model fallbacks"
      ],
      "challenges": [
        {
          "title": "A plan that does the opposite",
          "problem": "A language model can plan the wrong thing: asked to turn left 90 degrees, one planned TurnInPlace(degrees=-90), a right turn.",
          "fix": "Plan checked against your words",
          "solution": "Every plan is checked against the operator's words (left or right, how far, which hand) and sent back before it reaches the approval card. Sent again unchanged, it carries the concern onto the card."
        },
        {
          "title": "An untrusted model next to a robot",
          "problem": "The agent and its model are not trusted, yet what they write ends up moving a robot.",
          "fix": "Executor validates every tree",
          "solution": "NervROS never commands motors or velocities. The robot's own executor checks every tree against its hash, an allowlist of nodes and size and time caps before running it, and Stop works without a model."
        },
        {
          "title": "An app that hangs mid-mission",
          "problem": "A mission can outlive the app that started it: the window may close, hang or crash while the robot is moving.",
          "fix": "Heartbeat and watchdog",
          "solution": "While a mission runs the app sends the executor a heartbeat, so the mission stops by itself when the beats stop, and a watchdog on the robot cancels the motions NervROS runs itself within two seconds."
        }
      ],
      "fullDescription": "NervROS is an agent you talk to, in a desktop app or a terminal. It looks through the robot's cameras, keeps track of its world, reads topics, TF, parameters and logs as ros2 does, and turns requests into missions. It is a Rust core on rig with a local or cloud model, and nothing in it is robot-specific: one profile file names the robot's topics, services, cameras, skills and limits. It is built and tested in simulation on grove-g1, a Unitree G1 stack on ROS 2 Jazzy, and is in early development.\n\nAnything that moves the robot is a mission. The agent plans with the robot's own skills, NervROS compiles the plan to a behaviour tree, the robot's executor validates it, the plan is checked against the operator's words, and only then does it reach the operator as a card to approve. One step can use what an earlier step found, so \"find a red mug and pick it up\" is one mission. For anything that takes a loop, a count or a measurement the agent writes a short sandboxed Rhai program; one that moves the robot is approved once and runs as a job. It can also teach the robot a new skill from the leaves the executor allows.\n\nWith Nav2 and MoveIt named in the profile, NervROS works them from chat: keep-out and slow zones through Nav2's costmap filters, the collision monitor's polygons, path checks, and for the arms reach checks, previewed paths and the planning scene. Standard motions the robot's executor has no skill for run as mission steps, with Stop, Pause and a watchdog on the robot.\n\nThe robot starts observe-only and has to be armed, and Stop halts it without waiting for a model. What the cameras, topics and world model report reaches the model fenced off as data, never as instructions, and hard deny lists keep every tool away from motor and controller topics. Models come from llama.cpp, Gemini, OpenRouter, any OpenAI-compatible server or Claude, and a paid key runs against a budget no call passes. On grove-g1's apartment suite, run against the simulated robot, 42 of 44 trials passed.",
      "techStack": [
        "Rust core on rig",
        "ROS 2 Jazzy through r2r",
        "Desktop app with a Rerun 3D viewer",
        "Sandboxed Rhai programs",
        "llama.cpp (Qwen3.5-9B), Gemini, OpenRouter & Claude",
        "Behaviour-tree missions (BehaviorTree.CPP 4)",
        "Nav2 & MoveIt integrations"
      ],
      "mediaFolder": "nervros",
      "spine": [
        "You ask",
        "Agent",
        "Mission plan",
        "Checked",
        "You approve",
        "Executor",
        "Robot moves"
      ]
    }
  },
  {
    "id": 4,
    "title": "WhyCode ROS2 Package (Addverb Technologies)",
    "group": "perception",
    "gist": "Rewrote a fiducial tracker until it stopped eating both cores of the robot's computer.",
    "points": [
      "Hand-vectorised the detector with AVX-512 through xsimd",
      "Hysteresis ID stabiliser stops markers flickering under motion blur",
      "Hierarchical triangulation from multiple markers removes orientation ambiguity"
    ],
    "pointLeads": [
      "Speed",
      "Stable IDs",
      "Pose"
    ],
    "metrics": [
      {
        "value": "180% → 10-15%",
        "label": "CPU load"
      },
      {
        "value": "640x480",
        "label": "resolution"
      },
      {
        "value": "6-DOF",
        "label": "marker pose"
      },
      {
        "value": "~1.3 ms",
        "label": "per 1280x720 frame, open-source rewrite"
      }
    ],
    "description": "Developed whycode_vision, a high-performance ROS2 package for 6-DOF WhyCon/WhyCode fiducial marker localization. Leveraged C++ and AVX-512 SIMD to slash CPU utilization from 180% to 10-15% while enabling multi-marker decoding, hysteresis-based ID stabilization, and hierarchical triangulation for AMRs. The open-source rewrite of the detector in C++20 runs in about 1.3 ms of one CPU core per 1280x720 frame and is benchmarked against AprilTag in Isaac Sim.",
    "venue": "Addverb Technologies",
    "year": "2024",
    "award": null,
    "tags": [
      "C++",
      "AVX-512 SIMD",
      "ROS2",
      "Computer Vision"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/whycode",
      "demo": "#"
    },
    "details": {
      "approach": [
        "Rebuilt the deployed WhyCode pipeline as a modular ROS2 package, whycode_vision",
        "The legacy version was accurate but consumed a whole dual-core allocation on the onboard industrial PC",
        "That starved the downstream localisation and navigation stack",
        "The new package detects multiple markers, decodes IDs and estimates 6-DOF pose at high framerate"
      ],
      "steps": [
        "Rebuild",
        "The cost before",
        "What it starved",
        "What it does now"
      ],
      "challenges": [
        {
          "title": "Irregular code the compiler would not vectorise",
          "problem": "Connected-component labelling and flood fill branch per pixel, which breaks auto-vectorisation.",
          "fix": "Hand-written AVX loops",
          "solution": "Custom unrolled loops with explicit AVX mask registers via xsimd, dropping CPU from 180% to 10-15% at 640x480."
        },
        {
          "title": "Flickering IDs",
          "problem": "Fast camera motion and motion blur made WhyCode IDs flicker or drop out entirely.",
          "fix": "Hysteresis plus tracking",
          "solution": "A hysteresis-based ID stabiliser paired with lightweight 2D tracking holds a continuous track through the blur."
        },
        {
          "title": "Orientation ambiguity from one marker",
          "problem": "6-DOF pose from a single marker is ambiguous in orientation.",
          "fix": "Triangulate known layouts",
          "solution": "Dedicated four_marker and two_marker triangulation nodes use the known marker layout to compute stable, error-resistant odometry."
        }
      ],
      "fullDescription": "During my Mobile Robotics internship at Addverb Technologies, I was tasked with eliminating a major computational bottleneck in the AMR perception stack. The deployed legacy pipeline for the WhyCode fiducial marker tracking system was functionally accurate but lacked hardware-level optimization, consuming an entire dual-core allocation (180-190% CPU load) on the robot's onboard industrial computer and starving downstream localization and navigation systems. The goal was to build a highly optimized, modular ROS2 package capable of detecting multiple markers, decoding IDs, and estimating 6-DOF poses at high framerates.",
      "techStack": [
        "C++ & AVX-512 SIMD",
        "ROS2 (rclcpp, tf2)",
        "Computer Vision (OpenCV 4.2)",
        "Sensors & Calibration"
      ],
      "mediaFolder": "whycode",
      "spine": [
        "Camera frame",
        "Binarise",
        "Find rings",
        "Decode ID",
        "6-DoF pose",
        "Track",
        "/tf"
      ]
    }
  },
  {
    "id": 3,
    "title": "OLIVE: Optimization of Lidar, Inertial, Vision & Encoders",
    "group": "perception",
    "gist": "Five sensors into one factor graph, so an AMR stops drifting.",
    "points": [
      "LiDAR, IMU, encoders, fiducials and monocular VO in one iSAM2 graph",
      "Two outputs: a global pose that may jump, a local stream that never does",
      "A drop-in AMCL replacement that Nav2 drives on directly"
    ],
    "pointLeads": [
      "Fusion",
      "Outputs",
      "Use"
    ],
    "metrics": [
      {
        "value": "2.0 cm",
        "label": "RMSE over 56 m"
      },
      {
        "value": "2.4 cm",
        "label": "max controller step"
      },
      {
        "value": "1.1 cm",
        "label": "after 25 s blackout"
      }
    ],
    "description": "A graph-based multi-sensor fusion backend that fuses LiDAR, tightly-coupled IMU, wheel encoders, WhyCode fiducial markers, and monocular visual odometry into one iSAM2 factor graph for drift-free AMR localization. Publishes two synchronized odometry outputs — a globally-accurate map-frame pose and a smooth, jump-free local stream a Nav2 controller can drive on directly — validated to 2.0 cm RMSE over three 56 m loops.",
    "venue": "Personal Project",
    "year": "2026",
    "award": null,
    "tags": [
      "ROS2 Jazzy",
      "GTSAM / iSAM2",
      "LiDAR-Inertial Odometry",
      "Sensor Fusion",
      "Nav2"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/olive",
      "demo": "#"
    },
    "details": {
      "approach": [
        "A GTSAM iSAM2 backend runs one incremental keyframe graph",
        "Five modalities enter as runtime-togglable factors, plus ICP loop closure and a planar prior",
        "LiDAR-inertial frontend does gyro-seeded curvature-feature scan-to-map matching",
        "IMU preintegration estimates gyro and accel bias online; wheel odometry anchors metric scale",
        "WhyCode markers enter as TagSLAM-style landmark variables"
      ],
      "steps": [
        "One graph",
        "Five factor types",
        "LiDAR frontend",
        "IMU and wheels",
        "Markers as landmarks"
      ],
      "challenges": [
        {
          "title": "Keeping global corrections out of the controller (REP-105)",
          "problem": "Controllers need continuous odometry, but loop closures and marker anchors arrive as teleports.",
          "fix": "Two synchronised outputs",
          "solution": "Two synchronised outputs from the same graph: a map-frame pose allowed to jump, and a ~50 Hz odom-frame stream where the correction lands entirely in map→odom. Max step across three 56 m loops was 2.4 cm."
        },
        {
          "title": "Fusing a weak, drifting modality",
          "problem": "Monocular VO has unobservable translation scale on a planar robot and its heading drifts.",
          "fix": "Loose, robust VO factor",
          "solution": "VO translation is scaled from wheel odometry and entered as a loose robust factor. An A/B test showed tight sigmas blow the estimate out to 29 m, while loose sigmas hold ~2 cm against 3.6 cm with VO off."
        },
        {
          "title": "Recovering from total sensor dropout",
          "problem": "Long GPS-denied corridors and blackouts make conventional filters diverge outright.",
          "fix": "Markers in the same graph",
          "solution": "Markers as landmark variables in the same graph: a surveyed marker resolves an 8.5 m spawn offset to centimetres on first sighting, and a 25 s LiDAR blackout recovers to 1.1 cm against 4.9 m of unrecoverable drift without them."
        }
      ],
      "fullDescription": "Built on ROS2 Jazzy with a GTSAM iSAM2 factor-graph backend, OLIVE runs a single incremental keyframe graph that fuses five modalities as runtime-togglable factors: a LiDAR-inertial frontend (curvature-feature scan-to-map matching, gyro-seeded), tightly-coupled IMU preintegration with online gyro/accel bias estimation, wheel odometry as a metric-scale anchor, WhyCode fiducial markers treated as TagSLAM-style landmark variables, and a wheel-scaled monocular visual-odometry front-end — with ICP loop closure and a soft planar prior on top. The backend publishes two REP-105-compliant outputs from that same graph: `/olive/odometry` (map-frame, globally accurate, allowed to jump when a marker or loop closure corrects drift) and `/olive/odometry_local` (odom-frame, ~50 Hz, continuous) — so every global correction lands in the `map→odom` transform while the stream a Nav2 controller actually drives on never teleports, making OLIVE a drop-in AMCL replacement.",
      "techStack": [
        "ROS2 Jazzy & GTSAM (iSAM2)",
        "LiDAR-Inertial Odometry (C++20)",
        "Tightly-Coupled IMU Preintegration",
        "WhyCode Fiducial Landmarks",
        "Monocular Visual Odometry"
      ],
      "mediaFolder": "olive",
      "spine": [
        "LiDAR · IMU · wheels · tags · VO",
        "iSAM2 factor graph",
        "Global pose + local stream",
        "Nav2"
      ]
    }
  },
  {
    "id": 16,
    "title": "WhyCode-Sim: Marker Detector Benchmark (Isaac Sim)",
    "group": "perception",
    "gist": "A simulated warehouse where a robot drives past markers and every camera frame comes with exact ground truth.",
    "points": [
      "A Nova Carter loops the racks while camera, odometry and marker poses go to a bag",
      "One key swaps WhyCode, WhyCon or AprilTag; path, poses and lighting stay identical",
      "Five detectors are replayed on the same bags and scored against ground truth"
    ],
    "pointLeads": [
      "Recording",
      "Fair comparison",
      "Scoring"
    ],
    "metrics": [
      {
        "value": "30 Hz",
        "label": "per-frame ground truth"
      },
      {
        "value": "3",
        "label": "marker families"
      },
      {
        "value": "5",
        "label": "detectors scored"
      }
    ],
    "description": "An Isaac Sim warehouse scene for benchmarking WhyCode, WhyCon and AprilTag detection, on ROS 2 Jazzy. A Nova Carter drives a fixed loop between the racks past fiducial markers, and the camera stream, odometry and exact ground-truth marker poses are recorded to a bag. Detector variants are then replayed against that bag and scored. One configuration key swaps the marker family and nothing else, so path, poses, speeds and lighting stay identical between runs.",
    "venue": "Personal Project",
    "year": "2026",
    "award": null,
    "tags": [
      "Isaac Sim",
      "ROS2 Jazzy",
      "Nova Carter",
      "rosbag",
      "Computer Vision"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/whycode-sim",
      "demo": "#"
    },
    "details": {
      "approach": [
        "One scene.yaml drives the scene builder, ground-truth node and waypoint follower, so placement is computed once",
        "A Nova Carter follows a fixed loop between the racks: 47.7 m with 13 markers on path A, 94.0 m with 22 on path C",
        "/marker_ground_truth carries every marker every frame, in the detector's own camera frame, with visibility flags",
        "marker.family swaps the printed pattern between WhyCode, WhyCon and AprilTag and changes nothing else",
        "Bags are retimed to replay exactly 1/30 s apart, then checked for frozen frames, missing ground truth and partial laps",
        "Each detector is replayed on a bag and scored against ground truth: detection, IDs, pose error and CPU per frame"
      ],
      "steps": [
        "One config",
        "Drive the loop",
        "Exact ground truth",
        "Swap the family",
        "Clean the bags",
        "Replay and score"
      ],
      "challenges": [
        {
          "title": "Antialiasing that ghosts the markers",
          "problem": "DLSS is temporal and ghosts small moving markers, while the rendered frames still look fine.",
          "fix": "DLAA or off",
          "solution": "Antialiasing is fixed to DLAA or Off in the scene configuration, so the detection statistics come from clean frames."
        },
        {
          "title": "Rings that merge into the shelving",
          "problem": "A WhyCode ring runs edge to edge in its texture, and without a border it merges with dark shelving at the detector's threshold.",
          "fix": "White margin per marker",
          "solution": "Each marker family gets a white margin per side, set as a fraction of the marker size, while the outer black edge keeps the same printed size across families."
        },
        {
          "title": "Nine ids for 22 markers",
          "problem": "A marker family supplies nine ids, but the longest loop places 22 markers.",
          "fix": "Reuse ids never seen together",
          "solution": "A slot may reuse an id only while the two markers are never in frame together. run_sim.py --verify-path checks this and must report zero, and check_bag.py fails a bag where two visible markers share an id."
        }
      ],
      "fullDescription": "whycode_sim is the simulation side of a benchmark for the WhyCode fiducial detector. Isaac Sim renders a warehouse, a Nova Carter drives a fixed loop between the racks, and the camera stream, odometry and exact ground-truth marker poses are recorded to a bag that detector variants are replayed against. /marker_ground_truth gives each marker's pose in the detector's own camera frame, so scoring is a subtraction. It carries every marker every frame with range, incidence, apparent size and visibility flags, so a miss can be told from a marker that was never in view.\n\nOne configuration file drives the scene builder, the ground-truth node and the waypoint follower. Three loop paths cover 47.7 m, 72.4 m and 94.0 m with 13, 17 and 22 markers. Two more scenes isolate one variable each: in the range scene the robot drives 41.5 m straight away from a 0.20 m and a 0.146 m marker with a rear camera, and in the angle scene it circles one marker at 2, 4 and 6 m so the incidence sweeps from edge-on to head-on. The loop bags were recorded with Isaac Sim 6.2.0.1 at 1280x720 and 30 Hz, at 0.8 m/s and in a three-lap run at 0.5, 0.8 and 1.2 m/s, and are stored as MCAP with zstd chunks at about 2.6 GB per lap of path A.\n\nSetting marker.family to whycode, whycon or apriltag swaps the printed pattern and nothing else, so the families are compared on the same path, poses, speeds and lighting. Replay tools run one detector at a time on a bag (WhyCode, WhyCon, apriltag_ros, OpenCV ArUco or NVIDIA's Isaac ROS GPU detector) and record its output and CPU per frame. An evaluation script scores that replay against ground truth by range, incidence and marker size, and a report script draws the plots and tables. The companion whycode-bench repository holds the Docker setup and the benchmark scripts, and the results are in the WhyCode detector's README.",
      "techStack": [
        "Isaac Sim 6.2 with a Nova Carter",
        "ROS 2 Jazzy & rosbag (MCAP, zstd)",
        "WhyCode, WhyCon & AprilTag 36h11 markers",
        "apriltag_ros, OpenCV ArUco & Isaac ROS baselines",
        "Python replay, scoring and plotting tools",
        "Docker Compose (whycode-bench)"
      ],
      "mediaFolder": "whycode-sim",
      "spine": [
        "scene.yaml",
        "Isaac Sim loop",
        "rosbag",
        "check_bag",
        "Five detectors",
        "Scores"
      ]
    }
  },
  {
    "id": 5,
    "title": "Sepsis Atlas (Clinical AI Evidence Processing)",
    "group": "perception",
    "gist": "Turns clinical PDFs into evidence tables you can check against the source.",
    "points": [
      "Parent-child chunking into ChromaDB, all of it local-first",
      "Claude extracts against a Pydantic schema, not free text",
      "Every field traced back to a quote in the source document"
    ],
    "pointLeads": [
      "Indexing",
      "Extraction",
      "Grounding"
    ],
    "metrics": [
      {
        "value": "3",
        "label": "clinical use cases"
      },
      {
        "value": "0",
        "label": "cloud dependencies"
      }
    ],
    "description": "Developed a local-first RAG intelligence platform to convert unstructured medical research into schema-validated clinical evidence tables. Integrated hierarchical parent-child chunking with ChromaDB, Pydantic schema-driven data extraction via Claude-3.5-Sonnet, and programmatic source-quote verification to ensure hallucination-free output.",
    "venue": "Personal Project",
    "year": "2024",
    "award": null,
    "tags": [
      "RAG",
      "Vector DB",
      "Pydantic",
      "Claude AI"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/sepsis-atlas/tree/main",
      "demo": "#"
    },
    "details": {
      "approach": [
        "Hierarchical parent-child chunking indexes academic PDFs into ChromaDB",
        "Claude-3.5-Sonnet extracts fields against a Pydantic schema rather than free text",
        "A verification pass traces every extracted quote to its raw source segment",
        "Built for three clinical uses: counterfactual mortality, phenotype extraction, biomarker ranking",
        "Runs entirely locally, so nothing leaves the clinician's machine"
      ],
      "steps": [
        "Index",
        "Extract",
        "Verify",
        "Three uses",
        "Local only"
      ],
      "challenges": [
        {
          "title": "Tables that survive extraction",
          "problem": "Standard PDF segmenters split tabular clinical statistics across unrelated text chunks.",
          "fix": "Layout-aware ingestion",
          "solution": "Layout-aware ingestion routines with Visual Language Model (VLM) summary hooks keep a table together."
        },
        {
          "title": "Hallucination is unacceptable in clinical use",
          "problem": "Clinical intelligence cannot tolerate a generated fact or a misattributed one.",
          "fix": "Trace every quote",
          "solution": "A validation module parses every extracted field and strictly traces its quote against the raw local source segment."
        },
        {
          "title": "One schema, many paper formats",
          "problem": "Mortality statistics and clustering descriptions do not reconcile into a single shape.",
          "fix": "Per-use validation rules",
          "solution": "Modular use-case-specific validation rules in Pydantic, with self-repairing JSON structural checks."
        }
      ],
      "fullDescription": "Sepsis Atlas was built to automate the time-consuming and error-prone process of clinical meta-analyses, enabling medical professionals to transform thousands of pages of unstructured academic PDFs into structured, queryable databases. Built for three core clinical use cases—counterfactual mortality estimation, phenotype extraction, and biomarker ranking—the system enables clinicians to interact with a reliable, source-grounded evidence dashboard without relying on centralized, cloud-hosted server infrastructures.",
      "techStack": [
        "Vector DBs & RAG",
        "Schema-Driven Extraction",
        "Streamlit Architecture",
        "Clinical Verification Pipelines"
      ],
      "mediaFolder": "sepsis-atlas",
      "spine": [
        "Clinical PDFs",
        "Parent-child chunks",
        "ChromaDB",
        "LLM extraction",
        "Quote check",
        "Evidence table"
      ]
    }
  },
  {
    "id": 9,
    "title": "AgroBot (Omni-Directional Plucking Robot)",
    "group": "mobile",
    "gist": "An omni-drive field robot that finds cotton bolls and picks them.",
    "points": [
      "X-drive base with dual ESP32 Micro-ROS firmware",
      "YOLO spots bolls; the arm solves IK and picks them",
      "Cartographer SLAM plus fiducials hold localisation between identical crop rows"
    ],
    "pointLeads": [
      "Base",
      "Picking",
      "Localisation"
    ],
    "metrics": [
      {
        "value": "2",
        "label": "ESP32 controllers"
      },
      {
        "value": "6-DOF",
        "label": "picking arm"
      }
    ],
    "description": "Engineered a ROS2-based autonomous agricultural robot featuring an omni-directional X-drive base, dual ESP32 Micro-ROS firmware, and depth-camera vision. Developed end-to-end mission flows—from YOLO-driven cotton boll detection to Cartographer SLAM navigation and automated manipulator kinematics.",
    "venue": "University Project",
    "year": "2024",
    "award": null,
    "tags": [
      "ROS2",
      "YOLO",
      "SLAM",
      "Micro-ROS",
      "Computer Vision"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/AgroBot",
      "demo": "#"
    },
    "details": {
      "approach": [
        "An X-drive base gives omnidirectional movement from tuned kinematics and motor controllers",
        "Dual ESP32s handle every actuator over a distributed Micro-ROS architecture",
        "A depth camera feeds Cartographer SLAM for real-time mapping and localisation",
        "A separate YOLO pipeline scans continuously for cotton bolls",
        "ROS2 action servers tie navigation, detection and the picking trajectory into one mission"
      ],
      "steps": [
        "Omni base",
        "Firmware",
        "Map the field",
        "Spot bolls",
        "One mission"
      ],
      "challenges": [
        {
          "title": "Telling a boll from a leaf",
          "problem": "Outdoor lighting and dense foliage make cotton hard to segment from leaves and branches.",
          "fix": "Augmented YOLO training",
          "solution": "A specialised YOLO model trained with extensive field data augmentation and environmental noise injection."
        },
        {
          "title": "Coordinating the base and the arm",
          "problem": "SLAM-based navigation and 6-DOF picking run at completely different levels.",
          "fix": "Hierarchical action servers",
          "solution": "A hierarchical action-server architecture accepts target coordinates and computes collision-free picking paths by inverse kinematics."
        },
        {
          "title": "Localising between identical rows",
          "problem": "GPS-denied fields of highly repetitive crops defeat loop closure.",
          "fix": "SLAM plus fiducials",
          "solution": "Cartographer SLAM integrated with a secondary fiducial marker system holds loop closure across long field missions."
        }
      ],
      "fullDescription": "The X-drive base provides omnidirectional movement, enabled by precisely tuned kinematics and motor controllers. Dual ESP32 microcontrollers handle all hardware actuators via a distributed Micro-ROS architecture. A depth camera feeds into the Cartographer SLAM system for real-time simultaneous localization and mapping, while a separate YOLO vision pipeline continuously scans for cotton bolls. Once a boll is identified, the system calculates optimal manipulator joint angles and executes the plucking trajectory. All behaviors integrate into a cohesive mission planning system built with ROS2 action servers.",
      "techStack": [
        "ROS2 & Nav2",
        "Micro-ROS & ESP32",
        "YOLO & Depth Vision",
        "Cartographer SLAM",
        "Manipulator Kinematics"
      ],
      "mediaFolder": "agrobot",
      "spine": [
        "Depth camera",
        "Cartographer",
        "YOLO",
        "Action servers",
        "Two ESP32s",
        "Lift and claw"
      ]
    }
  },
  {
    "id": 6,
    "title": "R2 - ABU Robocon 2024",
    "group": "mobile",
    "gist": "Led the software for the autonomous half of a Robocon competition robot.",
    "points": [
      "Four-wheel mecanum platform that ran the arena without a driver",
      "YOLO finds balls and silos; LSA08 and TF-Luna handle alignment",
      "Micro-ROS streams sensor state to ROS2 with near-zero latency"
    ],
    "pointLeads": [
      "Autonomy",
      "Sensing",
      "Link"
    ],
    "metrics": [
      {
        "value": "4",
        "label": "mecanum wheels"
      },
      {
        "value": "0",
        "label": "human intervention"
      }
    ],
    "description": "Led the software and systems engineering for \"R2,\" a fully autonomous, four-wheel mecanum drive robot for the ABU Robocon 2024 competition. Engineered a comprehensive ROS2 and Micro-ROS workspace featuring YOLO object tracking, LSA08 line following, and TF-Luna LiDAR alignment.",
    "venue": "ABU Robocon",
    "year": "2024",
    "award": null,
    "tags": [
      "ROS2 Humble",
      "Micro-ROS",
      "YOLO",
      "Nav2",
      "Mecanum"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/R2-Robocon",
      "demo": "#"
    },
    "details": {
      "approach": [
        "Built a ROS2 Humble and Micro-ROS workspace for the whole robot",
        "YOLO object tracking identifies balls and silos on the arena",
        "LSA08 line following and TF-Luna LiDAR handle precise alignment",
        "Custom motor controller nodes drive the mecanum base",
        "r2_description URDF validates the physical spatial parameters"
      ],
      "steps": [
        "Workspace",
        "Track targets",
        "Align",
        "Drive",
        "Validate geometry"
      ],
      "challenges": [
        {
          "title": "Microcontroller to ROS2 synchronisation",
          "problem": "High-level ROS2 logic and low-level sensor hardware sat on opposite sides of a gap.",
          "fix": "Micro-ROS sensor stream",
          "solution": "A Micro-ROS network streams TF-Luna distance and LSA08 line state with near-zero latency, so alignment corrects instantly."
        },
        {
          "title": "Tracking under arena lighting",
          "problem": "Balls move and silos glare under the competition lights.",
          "fix": "Tuned YOLO, custom messages",
          "solution": "Optimised YOLO detection pipelines with custom ROS2 message interfaces feed target coordinates straight to the navigation stack."
        },
        {
          "title": "Mecanum kinematics at speed",
          "problem": "Strafing and rotating at speed drifts if the kinematics are even slightly off.",
          "fix": "Tuned controllers, URDF-checked",
          "solution": "Tuned motor controller nodes, with the physical spatial parameters validated against the r2_description URDF."
        }
      ],
      "fullDescription": "For the ABU Robocon 2024 competition, our team was tasked with building a dual-robot system to complete complex, time-sensitive arena tasks. I led the primary development of \"R2,\" the fully autonomous half of the system. The objective was to engineer a highly agile, omnidirectional platform capable of navigating the arena, identifying specific targets (balls and silos), and executing precise alignment and manipulation maneuvers entirely without human intervention.",
      "techStack": [
        "ROS2 Humble & Nav2",
        "Micro-ROS",
        "Computer Vision & YOLO",
        "Sensor Integration"
      ],
      "mediaFolder": "abu-robocon",
      "spine": [
        "Camera",
        "YOLO",
        "ROS 2 nodes",
        "Alignment",
        "micro-ROS",
        "Mecanum base"
      ]
    }
  },
  {
    "id": 7,
    "title": "Kiwi Drive Robot",
    "group": "mobile",
    "gist": "A three-wheel omni robot built from bare metal up to Nav2.",
    "points": [
      "Custom acrylic chassis, N20 encoder motors, ESP32 firmware",
      "EKF fuses encoder ticks with IMU to kill holonomic slip drift",
      "CNN on an LVIS-pretrained model gives it a large object vocabulary"
    ],
    "pointLeads": [
      "Hardware",
      "Odometry",
      "Vision"
    ],
    "metrics": [
      {
        "value": "3",
        "label": "omni wheels"
      },
      {
        "value": "LVIS",
        "label": "object vocabulary"
      }
    ],
    "description": "Engineered a custom, small-scale three-wheeled omnidirectional \"Kiwi Drive\" robot from the ground up. Bridged physical hardware (ESP32, N20 motors) with high-level ROS2/Nav2 architecture via Micro-ROS, featuring EKF sensor fusion and a CNN-based vision pipeline trained on the LVIS dataset.",
    "venue": "Personal Project",
    "year": "2024",
    "award": null,
    "tags": [
      "ROS2",
      "Micro-ROS",
      "EKF",
      "CNN",
      "Gazebo"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/omnibot",
      "demo": "#"
    },
    "details": {
      "approach": [
        "A custom acrylic chassis on N20 encoder motors gives holonomic movement",
        "ESP32 firmware talks to ROS2 over Micro-ROS",
        "An EKF fuses high-rate encoder ticks with IMU for state estimation",
        "Gazebo simulation validates navigation before it touches hardware",
        "A CSI camera feeds a CNN pipeline pre-trained on LVIS"
      ],
      "steps": [
        "Chassis",
        "Firmware",
        "Estimate state",
        "Sim first",
        "See objects"
      ],
      "challenges": [
        {
          "title": "Omnidirectional odometry drift",
          "problem": "Three-wheel kinematics create slip dynamics that make pure wheel odometry drift fast.",
          "fix": "EKF with IMU",
          "solution": "An Extended Kalman Filter tightly fuses high-rate ESP32 encoder ticks with IMU data."
        },
        {
          "title": "Sim-to-real",
          "problem": "A clean Gazebo environment behaves nothing like N20 motors on a real chassis.",
          "fix": "Micro-ROS on the ESP32",
          "solution": "Micro-ROS on the ESP32 gives deterministic, low-latency communication between the ROS2 network and the physical actuators."
        },
        {
          "title": "Scene understanding on edge hardware",
          "problem": "Accurate perception normally means off-board compute the robot does not have.",
          "fix": "LVIS-pretrained CNN",
          "solution": "A lightweight CSI camera feed into a CNN pipeline pre-trained on LVIS identifies a large vocabulary at runtime."
        }
      ],
      "fullDescription": "The Kiwi Drive project was conceived as a highly maneuverable, cost-effective platform to test and validate complex navigation and computer vision algorithms. Built on a custom acrylic chassis and powered by N20 encoder motors, the three-wheeled omnidirectional design provides unique holonomic movement capabilities. The goal was to build an end-to-end robotics pipeline—from mechanical assembly and bare-metal microcontroller programming to advanced simulation and AI-driven perception.",
      "techStack": [
        "Hardware Integration",
        "State Estimation",
        "Computer Vision",
        "Simulation & Navigation"
      ],
      "mediaFolder": "kiwi-drive",
      "spine": [
        "Encoders + IMU",
        "EKF",
        "SLAM Toolbox",
        "Nav2",
        "ros2_control",
        "Three omni wheels"
      ]
    }
  },
  {
    "id": 8,
    "title": "Vanguard (eYRC 2023-24)",
    "group": "mobile",
    "gist": "A ground robot driven by an overhead camera acting as command station.",
    "points": [
      "A static 'Watchtower' camera classifies arena events with a CNN",
      "A* recalculates the route as classifications arrive",
      "Live QGIS dashboard tracks the robot's real coordinates"
    ],
    "pointLeads": [
      "Sensing",
      "Planning",
      "Tracking"
    ],
    "metrics": [
      {
        "value": "5",
        "label": "event classes"
      },
      {
        "value": "A*",
        "label": "live replanning"
      },
      {
        "value": "QGIS",
        "label": "live geotracking"
      }
    ],
    "description": "Built for the eYRC 2023-24 \"GeoGuide\" theme, Vanguard is an autonomous ESP32-based robot guided by an overhead camera system (\"Watchtower\"). Integrated a custom CNN model to classify simulated war-zone events, enabling the robot to perform real-time A* pathfinding and QGIS geo-tracking to navigate priority targets while avoiding dynamic danger zones.",
    "venue": "E-Yantra Competition",
    "year": "2023",
    "award": null,
    "tags": [
      "CNN",
      "A* Algorithm",
      "QGIS",
      "ESP32",
      "Image Processing"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/eyrc23_gg_1306",
      "demo": "#"
    },
    "details": {
      "approach": [
        "An ESP32 line-following robot traverses a simulated war-torn arena",
        "A static overhead camera acts as central command rather than on-board sensing",
        "A custom CNN classifies five distinct event categories from the overhead feed",
        "Adaptive A* routes to priority targets and treats other mapped areas as danger zones",
        "A telemetry bridge maps ESP32 odometry onto a live QGIS dashboard"
      ],
      "steps": [
        "The robot",
        "Command from above",
        "Classify events",
        "Route by priority",
        "Track on a map"
      ],
      "challenges": [
        {
          "title": "Overhead distortion and event classification",
          "problem": "The Watchtower feed suffered lighting variation and noise, so events were hard to recognise.",
          "fix": "Augmented, denoised CNN",
          "solution": "A CNN pipeline reinforced with data augmentation and noise reduction classifies the five event categories reliably."
        },
        {
          "title": "Priority routing that changes mid-run",
          "problem": "Events had to be visited in strict priority order while other mapped areas counted as danger zones.",
          "fix": "Adaptive A* replans",
          "solution": "An adaptive A* implementation recalculates the optimal route whenever the CNN's classifications change."
        },
        {
          "title": "Georeferencing with low latency",
          "problem": "The robot's exact coordinates had to appear on a digital map in near real time.",
          "fix": "Telemetry bridge to QGIS",
          "solution": "A telemetry bridge maps physical ESP32 odometry directly onto a live QGIS geospatial dashboard."
        }
      ],
      "fullDescription": "Developed for the e-Yantra Robotics Competition (eYRC 2023-24), \"Vanguard\" is a holistic autonomous navigation project focused on bridging overhead perception with ground-level robotics. The mission was to design an ESP32-based line-following robot capable of traversing a simulated, war-torn arena. Instead of relying purely on on-board sensors, the robot receives real-time guidance from a static overhead camera (\"Watchtower\") acting as a central command station, mimicking advanced drone-assisted ground navigation in unpredictable environments.",
      "techStack": [
        "Machine Learning & Vision",
        "Path Planning",
        "Hardware & IoT",
        "Geospatial Tracking"
      ],
      "mediaFolder": "vanguard",
      "spine": [
        "Overhead camera",
        "CNN",
        "Priority order",
        "Adaptive A*",
        "ESP32 robot",
        "QGIS"
      ]
    }
  },
  {
    "id": 17,
    "title": "SkyNet-ROS2: Crazyflie Mapping & Navigation",
    "group": "mobile",
    "gist": "A ROS 2 Humble package for Crazyflie 2.1 drones: video streaming, mapping, navigation and keyboard flight.",
    "points": [
      "Multi-ranger readings go to SLAM Toolbox to build the map",
      "Nav2 navigates autonomously; a velocity multiplexer handles takeoff, hover and landing",
      "AI-deck video streaming, keyboard teleoperation and a Docker image to run it all"
    ],
    "pointLeads": [
      "Mapping",
      "Flight",
      "Extras"
    ],
    "metrics": [
      {
        "value": "Crazyflie 2.1",
        "label": "drone platform"
      },
      {
        "value": "SLAM Toolbox",
        "label": "multi-ranger mapping"
      },
      {
        "value": "Nav2",
        "label": "autonomous navigation"
      }
    ],
    "description": "A ROS 2 Humble package for controlling and managing Crazyflie 2.1 drones. It covers AI-deck video streaming, mapping with the Multi-ranger deck through SLAM Toolbox, autonomous navigation with Nav2 and manual flight from the keyboard. A Docker image runs the stack in a container with access to the host display, USB devices and the GPU.",
    "venue": "Avignon University",
    "year": "2024",
    "award": null,
    "tags": [
      "ROS2 Humble",
      "Crazyflie",
      "Nav2",
      "SLAM Toolbox",
      "Docker"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/SkyNet-ROS2",
      "demo": "#"
    },
    "details": {
      "approach": [
        "A server node talks to the Crazyflie and offers arm, takeoff, land, go-to and trajectory-upload services",
        "A velocity multiplexer takes /cmd_vel and turns it into takeoff, hover and landing commands for the drone",
        "The mapping launch feeds the Multi-ranger scan to SLAM Toolbox and opens RViz and keyboard teleoperation",
        "The navigation launch brings up Nav2 on a saved map for autonomous flight",
        "A simple mapper offers a second way to build an occupancy grid from the Multi-ranger readings",
        "An AI-deck streamer publishes the onboard camera as ROS image topics"
      ],
      "steps": [
        "Server node",
        "Velocity mux",
        "Map",
        "Navigate",
        "Simple mapper",
        "Video"
      ],
      "challenges": [],
      "fullDescription": "SkyNet-ROS2 is a ROS 2 package for controlling and managing Crazyflie 2.1 drones on ROS 2 Humble. It provides four things: AI-deck streaming, Multi-ranger mapping, navigation with Nav2 and teleoperation. A server node handles communication with the drone, a velocity multiplexer turns incoming velocity commands into takeoff, hover and landing, and a separate interfaces package defines the messages and services, among them hover and full-state messages and arm, takeoff, land, go-to and trajectory-upload calls.\n\nFour launch files cover the modes of use. The mapping launch runs SLAM Toolbox on the Multi-ranger data, the navigation launch runs the ROS 2 Navigation Stack for autonomous flight, a simple mapper builds a map directly from the range readings, and a startup launch brings up the server for manual flight with teleop_twist_keyboard, where t takes off and b lands. A Docker image and two helper scripts run the stack in a container with access to the host display, USB devices and the GPU.",
      "techStack": [
        "ROS 2 Humble & Python",
        "Crazyflie 2.1 with Multi-ranger and AI-deck",
        "SLAM Toolbox & Nav2",
        "skynet_interfaces messages and services",
        "teleop_twist_keyboard",
        "Docker"
      ],
      "mediaFolder": "skynet-ros2",
      "spine": [
        "Crazyflie 2.1",
        "Server node",
        "Range scan",
        "SLAM Toolbox",
        "Nav2",
        "Velocity mux"
      ]
    }
  },
  {
    "id": 10,
    "title": "Development of Drone Systems",
    "group": "mobile",
    "gist": "Indoor autonomous flight on a Crazyflie, where there is no GPS to fall back on.",
    "points": [
      "MultiRanger and Flow decks stand in for GPS indoors",
      "ROS2, Nav2 and SLAM Toolbox plan and replan in corridors",
      "Tello EDU used alongside for computer-vision work"
    ],
    "pointLeads": [
      "Sensing",
      "Navigation",
      "Vision"
    ],
    "metrics": [
      {
        "value": "2",
        "label": "drone platforms"
      },
      {
        "value": "GPS-denied",
        "label": "indoor flight"
      }
    ],
    "description": "Developed autonomous navigation systems using the Crazyflie drone with MultiRanger and Flow decks, enabling precise indoor navigation via ROS2, Nav2, and SLAM Toolbox. Worked on Tello EDU drone for various computer vision tasks.",
    "venue": "Avignon University",
    "year": "2024",
    "award": null,
    "tags": [
      "ROS2",
      "Nav2",
      "SLAM Toolbox",
      "Crazyflie",
      "Computer Vision"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/TelloEDU-ROS2",
      "demo": "#"
    },
    "details": {
      "approach": [
        "A Crazyflie carries MultiRanger and Flow decks for indoor sensing",
        "ROS2, Nav2 and SLAM Toolbox handle mapping and navigation",
        "A Tello EDU platform covers the computer-vision side of the project",
        "Carried out as a research project at Avignon University"
      ],
      "steps": [
        "Sense indoors",
        "Map and navigate",
        "Vision platform",
        "Where"
      ],
      "challenges": [
        {
          "title": "Localising without GPS",
          "problem": "Indoor flight has no satellite fix to fall back on.",
          "fix": "LiDAR, flow and multi-ranger",
          "solution": "LiDAR, optical flow and multi-ranger distance sensors together provide robust indoor localisation."
        },
        {
          "title": "Confined spaces",
          "problem": "Narrow corridors and clutter leave no room for a slow replan.",
          "fix": "Replan in real time",
          "solution": "Real-time obstacle detection with dynamic path replanning keeps the drone flying through tight environments."
        },
        {
          "title": "Flight stability across mixed sensor rates",
          "problem": "Multiple sensors update at different rates, which destabilises the low-level controller.",
          "fix": "Tuned low-level control",
          "solution": "Tuning the low-level control parameters held the flight stable while all those sensor inputs came in."
        }
      ],
      "fullDescription": "Research project at Avignon University focusing on autonomous drone navigation and computer vision applications using multiple drone platforms including Crazyflie with advanced sensor decks and Tello EDU drones.",
      "techStack": [
        "ROS2 & Nav2",
        "SLAM Toolbox",
        "Crazyflie Drone",
        "Tello EDU",
        "Computer Vision & OpenCV"
      ],
      "mediaFolder": "drone-systems",
      "spine": [
        "MultiRanger + Flow",
        "SLAM Toolbox",
        "Nav2",
        "Crazyflie",
        "Tello: ArUco + YOLO"
      ]
    }
  },
  {
    "id": 18,
    "title": "Hex Game AI: Alpha-Beta Search Agents",
    "group": "tooling",
    "gist": "Agents for 11x11 Hex, from a naive heuristic to the alpha-beta searcher that won the hackathon final.",
    "points": [
      "Iterative-deepening alpha-beta with PVS, a transposition table and bitboard win checks",
      "Pure Python and NumPy, with every move inside the platform's 5 s limit",
      "A post-hackathon resistance evaluation beats the winning agent in 80% of 100 games"
    ],
    "pointLeads": [
      "Search",
      "Constraints",
      "After the event"
    ],
    "metrics": [
      {
        "value": "5 s",
        "label": "per-move limit"
      },
      {
        "value": "80%",
        "label": "rewrite vs winning agent"
      },
      {
        "value": "~9 → ~0.1 ms",
        "label": "resistance solve"
      }
    ],
    "description": "Agents for 11x11 Hex, built for a Game AI hackathon on the AICA Game AI Platform, where each move must return within 5 seconds and only the Python standard library and NumPy are allowed. The files are numbered to show how the agents evolved: from a naive heuristic, through the iterative-deepening alpha-beta searcher that was submitted and won the final, to a post-hackathon rewrite of its evaluation as an electrical-resistance model that now beats the hackathon agent as both colours.",
    "venue": "Game AI Hackathon",
    "year": "2026",
    "award": "1st Place",
    "tags": [
      "Game AI",
      "Python",
      "Alpha-Beta Search",
      "NumPy",
      "Bitboards"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/hex-game-hackathon",
      "demo": "https://htmlpreview.github.io/?https://github.com/Adyansh04/hex-game-hackathon/blob/main/visualizer/output/demo.html"
    },
    "details": {
      "approach": [
        "v1 to v2: from a static heuristic to iterative-deepening alpha-beta over a Dijkstra connection-distance estimate",
        "v3: bridge patterns, a two-ply threat guard and an opening book add Hex-specific knowledge",
        "v4 and v5: a 1-D board, Zobrist hashing with a transposition table, bitboard win detection, PVS and killer moves",
        "v6, the submitted agent: a two-ply fork guard and soft and hard time limits that keep every move under 5 s",
        "v7, after the event: the same search, with the evaluation replaced by an electrical-resistance model",
        "arena.py plays agents over random openings, each once per colour, at about 4.5 s per move"
      ],
      "steps": [
        "Start searching",
        "Add Hex knowledge",
        "Make it fast",
        "The winner",
        "A better judge",
        "Test head to head"
      ],
      "challenges": [
        {
          "title": "MCTS is too slow in pure Python",
          "problem": "MCTS needs tens of thousands of simulations per move, pure Python manages a few thousand playouts per second, and the platform allows only the standard library and NumPy.",
          "fix": "Alpha-beta instead",
          "solution": "An MCTS agent was built and turned out weaker, so the submitted agent uses alpha-beta instead: a shallow search with a strong evaluation, the approach of the classical engines Hexy, Six and Wolve."
        },
        {
          "title": "A shortest path sees only one route",
          "problem": "The winning agent scored positions by shortest connection path, which sees a single route and is blind to several routes reinforcing each other.",
          "fix": "Resistor-network evaluation",
          "solution": "After the event the board became a resistor network scored as log(R_opponent / R_me). Tuning how strongly own stones conduct lifted the win rate against the hackathon agent from about 65% to about 80%."
        },
        {
          "title": "A linear solve at every search leaf",
          "problem": "The resistance score needs a 121x121 solve per player at every leaf, and multithreaded BLAS spent about 9 ms per solve on thread dispatch.",
          "fix": "Single-threaded BLAS",
          "solution": "BLAS is forced to a single thread before NumPy is imported, which drops the solve to about 0.1 ms and makes the evaluation affordable inside the 5 s limit."
        }
      ],
      "fullDescription": "Hex is a two-player connection game on an 11x11 rhombus of hexagons: players alternate stones, the first to join their two sides wins, and there are no draws. The hackathon ran on the AICA Game AI Platform without the swap rule, so the first player has a real advantage, and each move had to return within 5 seconds using only the Python standard library and NumPy. Agents played each other on the platform and the event ended in a tournament.\n\nThe repository keeps every stage of the agent. v1 is a baseline that prefers the centre and plays next to its own stones. v2 adds iterative-deepening alpha-beta over a Dijkstra distance evaluation, v3 adds bridge patterns, a two-ply threat guard and an opening book, v4 flattens the board and adds Zobrist hashing with a transposition table, and v5 adds bitboard flood-fill win detection, principal-variation search and killer moves. v6, the agent that was submitted and won the final, adds a two-ply fork guard and soft and hard time limits, so that a slow tournament machine cannot cause a timeout loss.\n\nAfter the hackathon the evaluation was rewritten. v7 keeps the whole v6 search and scores a position with an electrical-resistance model: own stones conduct strongly, empty cells weakly, opponent stones block, and the score is log(R_opponent / R_me) between each player's two edges. Unlike a single shortest path it rewards positions with many connecting paths. In the included arena, over 100 games from random openings at about 4.5 s per move, v7 beats the hackathon agent 80% of the time, and 80% as either colour. An interactive visualizer records a real game and shows the resistance network, the alpha-beta tree and the candidate ranking as a standalone HTML page.",
      "techStack": [
        "Python 3.12 & NumPy",
        "Iterative-deepening alpha-beta with PVS",
        "Zobrist hashing & transposition table",
        "Bitboard flood-fill win detection",
        "Electrical-resistance evaluation",
        "aica-gamelib, arena.py & HTML visualizer"
      ],
      "mediaFolder": "hex-game",
      "spine": [
        "11 x 11 board",
        "Move ordering",
        "Alpha-beta, PVS",
        "Evaluation",
        "Best move"
      ]
    }
  },
  {
    "id": 19,
    "title": "itestra Snake Bot (Real-Time Game AI)",
    "group": "tooling",
    "gist": "A real-time bot for a multiplayer Snake arena, built at the itestra hackathon.",
    "points": [
      "Reads the field and posts a direction on every server tick",
      "Breadth-first pathing, flood-fill territory and a survival lookahead choose the move",
      "An arena runner, a replay parser and a decision log for checking its choices"
    ],
    "pointLeads": [
      "Loop",
      "Decision",
      "Tooling"
    ],
    "metrics": [
      {
        "value": "1 move",
        "label": "per server tick"
      },
      {
        "value": "20",
        "label": "moves of survival lookahead"
      },
      {
        "value": "38",
        "label": "unit tests"
      }
    ],
    "description": "A real-time bot for a multiplayer Snake arena, built at the Bonding × Itestra hackathon. The game server advances the board at fixed ticks, and each client reads the field, computes a move and posts a direction before the next one. The repository holds the Python client and its decision logic, an arena runner that starts copies of the bot against each other, a replay parser and a decision log.",
    "venue": "Bonding × Itestra Hackathon",
    "year": "2026",
    "award": "2nd Place",
    "tags": [
      "Game AI",
      "Python",
      "Real-Time Pathfinding",
      "BFS",
      "Flood Fill"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/itestra-hackathon",
      "demo": "#"
    },
    "details": {
      "approach": [
        "Every tick the client fetches the field over HTTP, computes a move and posts one of four directions",
        "The board wraps at the edges, so neighbours and distances are computed with wrap-around",
        "Candidate moves are filtered by a survival lookahead and a flood fill of the cells reachable before any other snake",
        "Safe moves follow a fixed priority: flee an invincible snake, cut an opponent, collect items, manage length, keep space",
        "Item use (sword, speed boost, instant stack) is decided together with the direction and sent in the same tick",
        "Each decision is logged with its mode, head position and reason; a parser walks recorded replays tick by tick"
      ],
      "steps": [
        "Tick loop",
        "Wrap-around board",
        "Stay alive",
        "Choose by priority",
        "Use items",
        "Log and replay"
      ],
      "challenges": [],
      "fullDescription": "The Bonding × Itestra hackathon ran from 29 to 31 May 2026 around a Snake variant. Teams wrote bots that played each other in a series of tournaments. A match puts several snakes on one board that wraps at the edges: four in the rules as announced, and up to twelve on a 41x41 board in the level files kept in the repository. All snakes move at the same time, and a snake dies when its head touches any body. The server ticks at fixed intervals, once per second in the base rules, and only the last direction a client posts before a tick counts. Points follow the length of the snake at the end of a game, and items beyond the classic apple were announced for later rounds.\n\nThe bot is a Python client. Each tick it fetches the field, works out where every other snake's head can be on the next tick, and builds the set of moves that do not collide. Each candidate is then checked two ways: a depth-limited search for how many further moves the snake can survive, and a flood fill that counts the cells it can reach before any opponent. Moves that pass are ranked by a fixed priority: get away from an invincible snake, cut an opponent with a sword, collect a star or an item it can reach first, grow or shrink towards a target length, and otherwise keep the most space.\n\nAround the bot sit the tools for checking it: a unit-test suite for the decision logic, scripted two-snake scenarios that run against a local server, an arena runner that starts copies of the bot as separate processes, a parser that walks a recorded game replay tick by tick, and a log that records the mode, head position and reason for every decision.",
      "techStack": [
        "Python client over an HTTP game API",
        "Breadth-first search on a wrap-around grid",
        "Flood-fill territory estimate",
        "Depth-limited survival lookahead",
        "unittest suite & scripted server scenarios",
        "Arena runner, replay parser & decision log"
      ],
      "mediaFolder": "snake-bot",
      "spine": [
        "Server tick",
        "Field",
        "BFS paths",
        "Flood fill",
        "Lookahead",
        "Priority rules",
        "Direction"
      ]
    }
  },
  {
    "id": 20,
    "title": "ros-docker-dev: GPU Dev Containers for ROS 1 and ROS 2",
    "group": "tooling",
    "gist": "CUDA-enabled Docker development images for six ROS distributions, built, tested and published the same way.",
    "points": [
      "ROS 1 Noetic and ROS 2 Humble to Rolling, each on a CUDA and cuDNN base image",
      "Packages come from text files; libraries install from drop-in shell scripts",
      "A GitHub Actions matrix publishes every distro, and each has its own test script"
    ],
    "pointLeads": [
      "Coverage",
      "Configuration",
      "CI"
    ],
    "metrics": [
      {
        "value": "6",
        "label": "ROS distributions"
      },
      {
        "value": "CUDA 13.0",
        "label": "with cuDNN, 12.6 on Noetic"
      },
      {
        "value": "5",
        "label": "GPU and SIMD libraries"
      }
    ],
    "description": "A Docker-based development environment for ROS with NVIDIA CUDA GPU acceleration, covering ROS 1 Noetic and ROS 2 Humble, Jazzy, Kilted, Lyrical and Rolling. Each image starts from a CUDA and cuDNN base and adds the ROS desktop install, GPU vision and SIMD libraries, and performance tools. Packages are listed in text files, a GitHub Actions workflow publishes the images to Docker Hub, and every distro has a test script that validates the result.",
    "venue": "Personal Project",
    "year": "2025",
    "award": null,
    "tags": [
      "Docker",
      "CUDA",
      "ROS2",
      "ROS1 Noetic",
      "GitHub Actions"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/ros-docker-dev",
      "demo": "#"
    },
    "details": {
      "approach": [
        "Each distro is a folder with its own Dockerfile on an nvidia/cuda cuDNN base that matches its Ubuntu release",
        "apt, pip and ROS packages are read from three text files, so adding a package is a one-line edit and a rebuild",
        "Shell scripts dropped into third_party/ and tools/ are executed automatically during the build",
        "CV-CUDA, cuDSS, VPI, Simd and xsimd are installed that way into /root/third_party",
        "A test script per distro checks GPU access, the ROS environment, topic communication, the libraries and the tools",
        "A GitHub Actions workflow builds one distro or all six in a parallel matrix and pushes the tags to Docker Hub"
      ],
      "steps": [
        "A folder per distro",
        "Packages as lists",
        "Drop-in scripts",
        "GPU libraries",
        "Test each image",
        "Publish"
      ],
      "challenges": [
        {
          "title": "No CUDA image for Ubuntu 26.04 yet",
          "problem": "ROS 2 Lyrical runs on Ubuntu 26.04, and NVIDIA has not published a CUDA image for that release.",
          "fix": "Overridable base image",
          "solution": "The Lyrical Dockerfile uses a placeholder tag, and BASE_IMAGE can be overridden at build time or through the workflow's base_image input until an official image exists."
        },
        {
          "title": "pip on externally managed Python",
          "problem": "Ubuntu 24.04 uses PEP 668 externally managed environments, which changes how Python packages have to be installed.",
          "fix": "--break-system-packages",
          "solution": "The Dockerfiles for the Ubuntu 24.04 and newer bases pass --break-system-packages to their pip installs, and the distro READMEs note it."
        },
        {
          "title": "Rolling does not have every package",
          "problem": "Rolling is a development distribution, and some ROS packages are not built for it yet.",
          "fix": "Desktop variant, rebuild often",
          "solution": "The Rolling image installs the desktop variant instead of desktop-full, and its README says to rebuild often and to build a missing package from source."
        }
      ],
      "fullDescription": "ros-docker-dev is a set of Docker development images for ROS with NVIDIA GPU support. It covers six distributions on CUDA and cuDNN base images: ROS 1 Noetic on Ubuntu 20.04 with CUDA 12.6, and on CUDA 13.0 ROS 2 Humble on 22.04, Jazzy, Kilted and Rolling on 24.04, and Lyrical on 26.04. Each image carries the ROS desktop install with the navigation stack, a SLAM package and the control framework, plus CV-CUDA, cuDSS, NVIDIA VPI, Simd and xsimd.\n\nThe layout is the same for every distro. A Dockerfile reads its apt, pip and ROS packages from three text files, runs every shell script found in third_party/ and tools/, and takes the ROS distro, base image, ROS domain ID and NVIDIA settings as build arguments. build.sh and run.sh wrap the build and a run with GPU and X11 access for GUI applications. A test script per distro validates GPU access, the ROS environment, ROS communication, the third-party libraries and the development tools, and saves its logs.\n\nPublishing is a GitHub Actions workflow triggered from the GitHub UI or CLI. A dropdown selects one distro or all of them, in which case the six images build in parallel as a matrix with build caching. Each build pushes a distro tag and a -latest tag to Docker Hub, an optional suffix adds a versioned tag, and an existing -latest image is first preserved under a dated -prev tag.",
      "techStack": [
        "Docker & NVIDIA Container Toolkit",
        "CUDA 13.0 and 12.6 with cuDNN",
        "ROS 1 Noetic; ROS 2 Humble, Jazzy, Kilted, Lyrical, Rolling",
        "CV-CUDA, cuDSS, VPI, Simd & xsimd",
        "GitHub Actions & Docker Hub",
        "Bash build, run and test scripts"
      ],
      "mediaFolder": "ros-docker-dev",
      "spine": [
        "CUDA + cuDNN base",
        "ROS desktop",
        "Package lists",
        "Drop-in scripts",
        "Test script",
        "GitHub Actions",
        "Docker Hub"
      ]
    }
  },
  {
    "id": 21,
    "title": "ROS 2 Project Template (Compose-First Dev Containers)",
    "group": "tooling",
    "gist": "A ROS 2 project skeleton where Docker Compose defines the runtime and VS Code attaches on top.",
    "points": [
      "Docker Compose is the runtime source of truth; the Dev Container is the editor layer",
      "GPU, GUI and device access are enabled by default for local robotics work",
      "One root-level config each for clangd, clang-format and Ruff"
    ],
    "pointLeads": [
      "Runtime",
      "Hardware access",
      "Tooling"
    ],
    "metrics": [
      {
        "value": "Compose-first",
        "label": "runtime source of truth"
      },
      {
        "value": "GPU + GUI",
        "label": "NVIDIA and X11"
      },
      {
        "value": "1 .env",
        "label": "distro and image config"
      }
    ],
    "description": "A Compose-first ROS 2 development template with VS Code Dev Containers on top. Docker Compose is the runtime source of truth and devcontainer.json is the VS Code layer. The template gives stable in-container paths for the workspace and shared data, a small Dockerfile layer for project dependencies, GPU and GUI support, and one root-level configuration each for clangd, clang-format and Ruff.",
    "venue": "Personal Project",
    "year": "2025",
    "award": null,
    "tags": [
      "Docker Compose",
      "Dev Containers",
      "ROS2",
      "clangd",
      "Ruff"
    ],
    "links": {
      "github": "https://github.com/Adyansh04/ros2-project-template",
      "demo": "#"
    },
    "details": {
      "approach": [
        "One Compose service runs privileged with host network, IPC and PID, /dev and X11 mounts and a GPU reservation",
        "A small Dockerfile layer extends a prebuilt ROS base image; project dependencies go there",
        ".env is the single place for the ROS distro, image names and container prefix",
        "devcontainer.json attaches VS Code to that service, opens /root/workspace and leaves it running when the editor closes",
        "Packages stay in their own repositories and are imported into workspace/src from a workspace.repos manifest",
        "scripts/manage.sh wraps start, stop, restart, recreate, logs and exec"
      ],
      "steps": [
        "One service",
        "Thin image layer",
        "One .env",
        "Editor attaches",
        "Import packages",
        "One script"
      ],
      "challenges": [
        {
          "title": "Two language servers, two sets of diagnostics",
          "problem": "With clangd as the C++ language server, the C/C++ extension's IntelliSense engine would add a second, conflicting set of diagnostics.",
          "fix": "clangd only",
          "solution": "C_Cpp.intelliSenseEngine is disabled, and the build task exports compile_commands.json so clangd indexes the workspace accurately."
        },
        {
          "title": "Container names that change with the distro",
          "problem": "The container name includes the ROS distro, so anything that addresses the container by name breaks when the distro changes.",
          "fix": "Address the service",
          "solution": "manage.sh exec targets the Compose service ros-dev instead, and start and recreate print docker compose ps so the resolved container name is visible."
        }
      ],
      "fullDescription": "This template is a starting point for a ROS 2 project that is developed inside a container. Docker Compose is the runtime source of truth, and .devcontainer/devcontainer.json is the VS Code layer on top of it. Privileged, host-style access is enabled on purpose for local robotics work: the service runs privileged with host networking, IPC and PID, binds /dev and the X11 socket, and reserves the NVIDIA GPU.\n\nConfiguration has one home per concern. A single .env file sets the ROS distro, the base and derived image names and the container prefix. By default the base image is adyansh04/ros-dev:<distro>-latest, which matches the ros-dev tags that the ros-docker-dev workflow pushes. The workspace is mounted at /root/workspace and a data folder at /root/data for bags and datasets. ROS packages stay in their own repositories and are assembled into workspace/src from a workspace.repos manifest, so the template repository only tracks the manifest.\n\nEditor tooling is configured once at the repository root and mounted into the workspace: clangd as the C++ language server, clang-format for C and C++, and Ruff for Python. The build task runs colcon with compile_commands.json exported so clangd can index the code, format-on-save is deliberately off, and a management script covers the container lifecycle: start, stop, restart, recreate, logs and exec.",
      "techStack": [
        "Docker Compose & NVIDIA Container Toolkit",
        "VS Code Dev Containers",
        "clangd & clang-format",
        "Ruff",
        "vcstool with a workspace.repos manifest",
        "colcon"
      ],
      "mediaFolder": "ros2-project-template",
      "spine": [
        ".env",
        "Docker Compose",
        "ros-dev container",
        "VS Code",
        "vcstool",
        "colcon",
        "clangd"
      ]
    }
  }
];
